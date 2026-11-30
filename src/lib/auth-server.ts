import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { validateEmailRequired, validatePhoneNumber } from './validation';

export type AuthUserRole = 'ADMIN' | 'EMPLOYEE' | 'CUSTOMER';
export type AuthAccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION' | 'DEACTIVATED';

export interface StoredAuthUser {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  email: string;
  mobileNumber: string;
  passwordHash: string;
  role: AuthUserRole;
  emailVerified: boolean;
  accountStatus: AuthAccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoredPasswordResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface StoredUserSession {
  sessionId: string; // hashed session token
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface StoredEmailVerificationToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

interface AuthDbFile {
  users: StoredAuthUser[];
  sessions: StoredUserSession[];
  passwordResetTokens: StoredPasswordResetToken[];
  emailVerificationTokens: StoredEmailVerificationToken[];
  loginOtps?: { mobile: string; codeHash: string; expiresAt: string; attempts: number }[];
}

export const SESSION_COOKIE_NAME = 'agri_session';
export const CSRF_COOKIE_NAME = 'agri_csrf';
export const SIGNED_TOKEN_COOKIE_NAME = 'agri_session_jwt';

function getSigningSecret(): string {
  return process.env.AUTH_SECRET || process.env.SESSION_SECRET || 'agrimart-mega-hmac-session-secret-2026';
}

export function signUserToken(user: StoredAuthUser, expiresAt: Date): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      fullName: user.fullName,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      gender: user.gender || '',
      email: user.email,
      mobileNumber: user.mobileNumber,
      role: user.role,
      emailVerified: user.emailVerified,
      accountStatus: user.accountStatus,
      exp: expiresAt.getTime(),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedUserToken(token?: string): StoredAuthUser | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!data?.id || !data?.exp || Date.now() > Number(data.exp)) return null;
    if (data.accountStatus === 'SUSPENDED' || data.accountStatus === 'DEACTIVATED') return null;
    const nowIso = new Date().toISOString();
    return {
      id: data.id,
      fullName: data.fullName || 'Agri Mart Member',
      firstName: data.firstName || '',
      lastName: data.lastName || '',
      gender: data.gender || '',
      email: data.email || '',
      mobileNumber: data.mobileNumber || '',
      passwordHash: '',
      role: data.role || 'CUSTOMER',
      emailVerified: Boolean(data.emailVerified),
      accountStatus: data.accountStatus || 'ACTIVE',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch {
    return null;
  }
}

const AUTH_DB_PATH = path.join(process.cwd(), 'data', 'auth-db.json');
const TMP_AUTH_DB_PATH = path.join('/tmp', 'auth-db.json');

const globalAuthCache = globalThis as unknown as {
  __agriAuthDb?: AuthDbFile;
  __agriLoginRateLimit?: Map<string, { count: number; resetAt: number }>;
};

// -------------------- Password & Token Cryptography --------------------

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

// -------------------- Validation & Sanitization --------------------

export function sanitizeText(input: unknown): string {
  return String(input || '').trim().replace(/[<>]/g, '');
}

export function validateEmailFormat(email: string): boolean {
  return validateEmailRequired(email).valid;
}

export function validatePasswordStrength(password: string): { valid: boolean; error?: string } {
  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      error: 'Password must include uppercase, lowercase, and at least one number.',
    };
  }
  return { valid: true };
}

export function validateMobileFormat(mobile: string): boolean {
  return validatePhoneNumber(mobile).valid;
}

// -------------------- Rate Limiting --------------------

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
  if (!globalAuthCache.__agriLoginRateLimit) {
    globalAuthCache.__agriLoginRateLimit = new Map();
  }
  const map = globalAuthCache.__agriLoginRateLimit;
  const now = Date.now();
  const entry = map.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= 10) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

export function recordFailedLoginAttempt(key: string) {
  if (!globalAuthCache.__agriLoginRateLimit) {
    globalAuthCache.__agriLoginRateLimit = new Map();
  }
  const map = globalAuthCache.__agriLoginRateLimit;
  const now = Date.now();
  const entry = map.get(key);
  if (!entry || now > entry.resetAt) {
    map.set(key, { count: 1, resetAt: now + 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function clearLoginRateLimit(key: string) {
  globalAuthCache.__agriLoginRateLimit?.delete(key);
}

export function clearLoginRateLimitForIdentifier(identifier: string) {
  if (!globalAuthCache.__agriLoginRateLimit || !identifier) return;
  for (const key of Array.from(globalAuthCache.__agriLoginRateLimit.keys())) {
    if (key.endsWith(`:${identifier}`)) {
      globalAuthCache.__agriLoginRateLimit.delete(key);
    }
  }
}

// -------------------- Storage Layer (PostgreSQL + Local/Vercel Fallback) --------------------

function getWritablePath(): string {
  return process.env.VERCEL ? TMP_AUTH_DB_PATH : AUTH_DB_PATH;
}

function readAuthFile(): AuthDbFile {
  const candidates = process.env.VERCEL ? [TMP_AUTH_DB_PATH, AUTH_DB_PATH] : [AUTH_DB_PATH, TMP_AUTH_DB_PATH];
  let primary: AuthDbFile | null = null;
  let secondary: AuthDbFile | null = null;
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as AuthDbFile;
        if (!primary) primary = parsed;
        else if (!secondary) secondary = parsed;
      }
    } catch {
      // try next
    }
  }
  if (primary) {
    if (secondary?.users?.length) {
      const seen = new Set(primary.users.map((u) => u.id));
      for (const u of secondary.users) {
        if (!seen.has(u.id)) primary.users.push(u);
      }
    }
    globalAuthCache.__agriAuthDb = primary;
    return primary;
  }
  if (globalAuthCache.__agriAuthDb) return globalAuthCache.__agriAuthDb;
  const empty: AuthDbFile = {
    users: [],
    sessions: [],
    passwordResetTokens: [],
    emailVerificationTokens: [],
  };
  globalAuthCache.__agriAuthDb = empty;
  return empty;
}

function writeAuthFile(data: AuthDbFile) {
  globalAuthCache.__agriAuthDb = data;
  const payload = JSON.stringify(data, null, 2);
  const target = getWritablePath();
  try {
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(target, payload, 'utf-8');
  } catch {
    try {
      const tmpDir = path.dirname(TMP_AUTH_DB_PATH);
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
      fs.writeFileSync(TMP_AUTH_DB_PATH, payload, 'utf-8');
    } catch {
      // keep in-memory cache
    }
  }
}

async function getPrismaSafe() {
  if (!process.env.DATABASE_URL) return null;
  const cache = globalThis as unknown as { __agriPrismaDownUntil?: number; __agriPrismaReady?: boolean };
  if (cache.__agriPrismaDownUntil && Date.now() < cache.__agriPrismaDownUntil) {
    return null;
  }
  try {
    const { prisma } = await import('./prisma');
    if (!cache.__agriPrismaReady) {
      await Promise.race([
        prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) => setTimeout(() => reject(new Error('DB timeout')), 1500)),
      ]);
      cache.__agriPrismaReady = true;
    }
    return prisma;
  } catch {
    cache.__agriPrismaReady = false;
    cache.__agriPrismaDownUntil = Date.now() + 60_000;
    return null;
  }
}

export function toPublicUser(u: StoredAuthUser) {
  const parts = String(u.fullName || '').trim().split(/\s+/);
  const derivedFirst = u.firstName || parts[0] || '';
  const derivedLast = u.lastName ?? (parts.length > 1 ? parts.slice(1).join(' ') : '');
  return {
    id: u.id,
    fullName: u.fullName,
    name: u.fullName,
    firstName: derivedFirst,
    lastName: derivedLast,
    gender: u.gender || '',
    email: u.email,
    mobileNumber: u.mobileNumber,
    mobile: u.mobileNumber,
    phone: u.mobileNumber,
    role: u.role,
    emailVerified: u.emailVerified,
    accountStatus: u.accountStatus,
    createdAt: u.createdAt,
  };
}

// -------------------- Auth Operations --------------------

export function normalizeMobile10(mobile: string): string {
  const digits = String(mobile || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export async function findUserByMobile(mobile: string): Promise<StoredAuthUser | null> {
  const clean = normalizeMobile10(mobile);
  if (clean.length !== 10) return null;
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      const row = await (prisma as any).authUser.findFirst({
        where: {
          OR: [{ mobileNumber: clean }, { mobileNumber: `+91${clean}` }, { mobileNumber: `+91 ${clean}` }],
        },
      });
      if (row) {
        return mergeExtendedProfile({
          ...row,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        });
      }
    } catch {
      // fallback
    }
  }
  const db = readAuthFile();
  return db.users.find((u) => normalizeMobile10(u.mobileNumber) === clean) || null;
}

export function createLoginOtp(mobile: string, code: string): void {
  const clean = normalizeMobile10(mobile);
  const db = readAuthFile();
  const list = (db.loginOtps || []).filter(
    (o) => o.mobile !== clean && new Date(o.expiresAt) > new Date()
  );
  list.push({
    mobile: clean,
    codeHash: hashToken(String(code).trim()),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    attempts: 0,
  });
  db.loginOtps = list;
  writeAuthFile(db);
}

export function verifyLoginOtp(mobile: string, code: string): { valid: boolean; error?: string } {
  const clean = normalizeMobile10(mobile);
  const db = readAuthFile();
  const list = db.loginOtps || [];
  const rec = list.find((o) => o.mobile === clean);
  if (!rec) {
    return { valid: false, error: 'OTP not found or expired. Please request a new OTP.' };
  }
  if (new Date(rec.expiresAt) <= new Date()) {
    db.loginOtps = list.filter((o) => o.mobile !== clean);
    writeAuthFile(db);
    return { valid: false, error: 'OTP has expired. Please request a new OTP.' };
  }
  if (rec.attempts >= 5) {
    db.loginOtps = list.filter((o) => o.mobile !== clean);
    writeAuthFile(db);
    return { valid: false, error: 'Too many invalid OTP attempts. Please request a new OTP.' };
  }
  if (rec.codeHash !== hashToken(String(code).trim())) {
    rec.attempts += 1;
    writeAuthFile(db);
    return { valid: false, error: 'Invalid OTP code. Please check and try again.' };
  }
  db.loginOtps = list.filter((o) => o.mobile !== clean);
  writeAuthFile(db);
  return { valid: true };
}

export async function findUserByEmail(email: string): Promise<StoredAuthUser | null> {
  const normalized = email.trim().toLowerCase();
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      const row = await (prisma as any).authUser.findUnique({ where: { email: normalized } });
      if (row) {
        return mergeExtendedProfile({
          ...row,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        });
      }
    } catch {
      // fall back to file store if table not migrated yet
    }
  }
  const db = readAuthFile();
  return db.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export async function findUserById(id: string): Promise<StoredAuthUser | null> {
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      const row = await (prisma as any).authUser.findUnique({ where: { id } });
      if (row) {
        return mergeExtendedProfile({
          ...row,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        });
      }
    } catch {
      // fallback
    }
  }
  const db = readAuthFile();
  return db.users.find((u) => u.id === id) || null;
}

export async function createUser(input: {
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
}): Promise<StoredAuthUser> {
  const now = new Date().toISOString();
  const user: StoredAuthUser = {
    id: crypto.randomUUID(),
    fullName: sanitizeText(input.fullName),
    email: input.email.trim().toLowerCase(),
    mobileNumber: normalizeMobile10(input.mobileNumber) || sanitizeText(input.mobileNumber),
    passwordHash: hashPassword(input.password),
    role: 'CUSTOMER', // Always CUSTOMER on public registration; cannot be escalated by client
    emailVerified: false,
    accountStatus: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      await (prisma as any).authUser.create({
        data: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          mobileNumber: user.mobileNumber,
          passwordHash: user.passwordHash,
          role: 'CUSTOMER',
          emailVerified: false,
          accountStatus: 'ACTIVE',
        },
      });
      return user;
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  db.users.push(user);
  writeAuthFile(db);
  return user;
}

export async function updateUserPassword(userId: string, newPassword: string): Promise<void> {
  const passwordHash = hashPassword(newPassword);
  const now = new Date().toISOString();

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      await (prisma as any).authUser.update({
        where: { id: userId },
        data: { passwordHash },
      });
      await (prisma as any).userSession.deleteMany({ where: { userId } });
      return;
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  const u = db.users.find((usr) => usr.id === userId);
  if (u) {
    u.passwordHash = passwordHash;
    u.updatedAt = now;
  }
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  writeAuthFile(db);
}

export async function markUserEmailVerified(userId: string): Promise<void> {
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      await (prisma as any).authUser.update({
        where: { id: userId },
        data: { emailVerified: true, accountStatus: 'ACTIVE' },
      });
      return;
    } catch {
      // fallback
    }
  }
  const db = readAuthFile();
  const u = db.users.find((usr) => usr.id === userId);
  if (u) {
    u.emailVerified = true;
    u.accountStatus = 'ACTIVE';
    u.updatedAt = new Date().toISOString();
    writeAuthFile(db);
  }
}

export async function updateUserProfile(
  userId: string,
  updates: {
    firstName?: string;
    lastName?: string;
    gender?: string;
    email?: string;
    mobileNumber?: string;
  },
  fallbackUser?: StoredAuthUser
): Promise<{ success: boolean; user?: StoredAuthUser; error?: string }> {
  const now = new Date().toISOString();
  const prisma = await getPrismaSafe();
  const db = readAuthFile();
  let target = db.users.find((u) => u.id === userId);

  if (!target && fallbackUser) {
    target = { ...fallbackUser, updatedAt: now };
    db.users.push(target);
  }

  let nextFirst = updates.firstName !== undefined ? sanitizeText(updates.firstName) : target?.firstName;
  let nextLast = updates.lastName !== undefined ? sanitizeText(updates.lastName) : target?.lastName;
  let nextFullName = target?.fullName || fallbackUser?.fullName || 'Agri Mart Member';
  if (updates.firstName !== undefined || updates.lastName !== undefined) {
    nextFullName = [nextFirst || '', nextLast || ''].filter(Boolean).join(' ').trim() || nextFullName;
  }

  let nextEmail = target?.email || fallbackUser?.email || '';
  if (updates.email !== undefined) {
    const emailRes = validateEmailRequired(updates.email);
    if (!emailRes.valid || !emailRes.cleaned) {
      return { success: false, error: emailRes.error || 'Please enter a valid email address.' };
    }
    const conflict = db.users.find((u) => u.id !== userId && u.email.toLowerCase() === emailRes.cleaned);
    if (conflict) {
      return { success: false, error: 'This email address is already registered to another account.' };
    }
    nextEmail = emailRes.cleaned;
  }

  let nextMobile = target?.mobileNumber || fallbackUser?.mobileNumber || '';
  if (updates.mobileNumber !== undefined) {
    const phoneRes = validatePhoneNumber(updates.mobileNumber);
    if (!phoneRes.valid || !phoneRes.cleaned) {
      return { success: false, error: phoneRes.error || 'Please enter a valid 10-digit mobile number.' };
    }
    const conflict = db.users.find(
      (u) => u.id !== userId && normalizeMobile10(u.mobileNumber) === phoneRes.cleaned
    );
    if (conflict) {
      return { success: false, error: 'This mobile number is already registered to another account.' };
    }
    nextMobile = phoneRes.cleaned;
  }

  const nextGender = updates.gender !== undefined ? sanitizeText(updates.gender) : target?.gender || '';

  if (prisma && (prisma as any).authUser) {
    try {
      await (prisma as any).authUser.update({
        where: { id: userId },
        data: {
          fullName: nextFullName,
          email: nextEmail,
          mobileNumber: nextMobile,
        },
      });
    } catch {
      // ignore if prisma schema doesn't have custom columns or row is in json store
    }
  }

  if (target) {
    target.firstName = nextFirst;
    target.lastName = nextLast;
    target.fullName = nextFullName;
    target.gender = nextGender;
    target.email = nextEmail;
    target.mobileNumber = nextMobile;
    target.updatedAt = now;
    writeAuthFile(db);
    return { success: true, user: target };
  }

  return {
    success: true,
    user: {
      ...(fallbackUser as StoredAuthUser),
      firstName: nextFirst,
      lastName: nextLast,
      fullName: nextFullName,
      gender: nextGender,
      email: nextEmail,
      mobileNumber: nextMobile,
      updatedAt: now,
    },
  };
}

export async function setUserAccountStatus(
  userId: string,
  status: AuthAccountStatus
): Promise<StoredAuthUser | null> {
  const now = new Date().toISOString();
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      await (prisma as any).authUser.update({
        where: { id: userId },
        data: { accountStatus: status },
      });
      if (status === 'DEACTIVATED' || status === 'SUSPENDED') {
        await (prisma as any).userSession.deleteMany({ where: { userId } });
      }
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  const u = db.users.find((usr) => usr.id === userId);
  if (u) {
    u.accountStatus = status;
    u.updatedAt = now;
    if (status === 'DEACTIVATED' || status === 'SUSPENDED') {
      db.sessions = db.sessions.filter((s) => s.userId !== userId);
    }
    writeAuthFile(db);
    return u;
  }
  return null;
}

export async function deleteUserAccount(userId: string): Promise<void> {
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authUser) {
    try {
      await (prisma as any).userSession.deleteMany({ where: { userId } });
      await (prisma as any).authUser.delete({ where: { id: userId } });
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  db.users = db.users.filter((usr) => usr.id !== userId);
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  writeAuthFile(db);
}

export async function createSession(userId: string, rememberMe = false): Promise<{ rawSessionToken: string; csrfToken: string; expiresAt: Date }> {
  const rawSessionToken = generateSecureToken();
  const csrfToken = generateSecureToken();
  const sessionHash = hashToken(rawSessionToken);
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).userSession) {
    try {
      await (prisma as any).userSession.create({
        data: {
          sessionId: sessionHash,
          userId,
          expiresAt,
        },
      });
      return { rawSessionToken, csrfToken, expiresAt };
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  db.sessions.push({
    sessionId: sessionHash,
    userId,
    expiresAt: expiresAt.toISOString(),
    createdAt: new Date().toISOString(),
  });
  writeAuthFile(db);
  return { rawSessionToken, csrfToken, expiresAt };
}

export async function deleteSessionByRawToken(rawToken: string): Promise<void> {
  const sessionHash = hashToken(rawToken);
  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).userSession) {
    try {
      await (prisma as any).userSession.deleteMany({ where: { sessionId: sessionHash } });
      return;
    } catch {
      // fallback
    }
  }
  const db = readAuthFile();
  db.sessions = db.sessions.filter((s) => s.sessionId !== sessionHash);
  writeAuthFile(db);
}

function mergeExtendedProfile(user: StoredAuthUser, signedJwt?: string): StoredAuthUser {
  const db = readAuthFile();
  const fileUser = db.users.find((u) => u.id === user.id);
  const jwtUser = signedJwt ? verifySignedUserToken(signedJwt) : null;
  return {
    ...user,
    firstName: user.firstName || fileUser?.firstName || (jwtUser?.id === user.id ? jwtUser.firstName : '') || '',
    lastName: user.lastName || fileUser?.lastName || (jwtUser?.id === user.id ? jwtUser.lastName : '') || '',
    gender: user.gender || fileUser?.gender || (jwtUser?.id === user.id ? jwtUser.gender : '') || '',
  };
}

export async function getSessionUserFromRequest(request?: NextRequest): Promise<StoredAuthUser | null> {
  let rawToken: string | undefined;
  let signedJwt: string | undefined;
  if (request) {
    rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    signedJwt = request.cookies.get(SIGNED_TOKEN_COOKIE_NAME)?.value;
  } else {
    const cookieStore = await cookies();
    rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    signedJwt = cookieStore.get(SIGNED_TOKEN_COOKIE_NAME)?.value;
  }

  if (rawToken) {
    const sessionHash = hashToken(rawToken);
    const now = new Date();

    const prisma = await getPrismaSafe();
    if (prisma && (prisma as any).userSession) {
      try {
        const sess = await (prisma as any).userSession.findUnique({
          where: { sessionId: sessionHash },
          include: { user: true },
        });
        if (sess && new Date(sess.expiresAt) > now && sess.user.accountStatus !== 'SUSPENDED' && sess.user.accountStatus !== 'DEACTIVATED') {
          return mergeExtendedProfile(
            {
              ...sess.user,
              createdAt: sess.user.createdAt.toISOString(),
              updatedAt: sess.user.updatedAt.toISOString(),
            },
            signedJwt
          );
        }
        if (sess && new Date(sess.expiresAt) <= now) {
          await (prisma as any).userSession.delete({ where: { sessionId: sessionHash } }).catch(() => {});
          return null;
        }
      } catch {
        // fallback
      }
    }

    const db = readAuthFile();
    const sess = db.sessions.find((s) => s.sessionId === sessionHash);
    if (sess) {
      if (new Date(sess.expiresAt) <= now) {
        db.sessions = db.sessions.filter((s) => s.sessionId !== sessionHash);
        writeAuthFile(db);
        return null;
      }
      const user = db.users.find((u) => u.id === sess.userId);
      if (user && user.accountStatus !== 'SUSPENDED' && user.accountStatus !== 'DEACTIVATED') return user;
    }
  }

  return verifySignedUserToken(signedJwt);
}

export async function createPasswordResetToken(userId: string): Promise<string> {
  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 mins

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authPasswordResetToken) {
    try {
      await (prisma as any).authPasswordResetToken.create({
        data: { id: crypto.randomUUID(), userId, tokenHash, expiresAt },
      });
      return rawToken;
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  db.passwordResetTokens.push({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt: expiresAt.toISOString(),
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  writeAuthFile(db);
  return rawToken;
}

export async function consumePasswordResetToken(rawToken: string): Promise<string | null> {
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).authPasswordResetToken) {
    try {
      const rec = await (prisma as any).authPasswordResetToken.findUnique({ where: { tokenHash } });
      if (!rec || rec.usedAt || new Date(rec.expiresAt) <= now) return null;
      await (prisma as any).authPasswordResetToken.update({
        where: { id: rec.id },
        data: { usedAt: now },
      });
      return rec.userId;
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  const rec = db.passwordResetTokens.find((t) => t.tokenHash === tokenHash);
  if (!rec || rec.usedAt || new Date(rec.expiresAt) <= now) return null;
  rec.usedAt = now.toISOString();
  writeAuthFile(db);
  return rec.userId;
}

export async function createEmailVerificationToken(userId: string): Promise<string> {
  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).emailVerificationToken) {
    try {
      await (prisma as any).emailVerificationToken.create({
        data: { id: crypto.randomUUID(), userId, tokenHash, expiresAt },
      });
      return rawToken;
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  db.emailVerificationTokens.push({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt: expiresAt.toISOString(),
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  writeAuthFile(db);
  return rawToken;
}

export async function consumeEmailVerificationToken(rawToken: string): Promise<string | null> {
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const prisma = await getPrismaSafe();
  if (prisma && (prisma as any).emailVerificationToken) {
    try {
      const rec = await (prisma as any).emailVerificationToken.findUnique({ where: { tokenHash } });
      if (!rec || rec.usedAt || new Date(rec.expiresAt) <= now) return null;
      await (prisma as any).emailVerificationToken.update({
        where: { id: rec.id },
        data: { usedAt: now },
      });
      return rec.userId;
    } catch {
      // fallback
    }
  }

  const db = readAuthFile();
  const rec = db.emailVerificationTokens.find((t) => t.tokenHash === tokenHash);
  if (!rec || rec.usedAt || new Date(rec.expiresAt) <= now) return null;
  rec.usedAt = now.toISOString();
  writeAuthFile(db);
  return rec.userId;
}

// -------------------- Middleware Helpers --------------------

export function isHttpsRequest(request?: NextRequest): boolean {
  if (!request) return false;
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return request.nextUrl?.protocol === 'https:';
}

export function setAuthCookies(
  response: NextResponse,
  rawSessionToken: string,
  csrfToken: string,
  expiresAt: Date,
  isSecure = false,
  user?: StoredAuthUser
) {
  response.cookies.set(SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    expires: expiresAt,
  });
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    expires: expiresAt,
  });
  if (user) {
    response.cookies.set(SIGNED_TOKEN_COOKIE_NAME, signUserToken(user, expiresAt), {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure,
      path: '/',
      expires: expiresAt,
    });
  }
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, '', { httpOnly: true, path: '/', maxAge: 0 });
  response.cookies.set(CSRF_COOKIE_NAME, '', { httpOnly: false, path: '/', maxAge: 0 });
  response.cookies.set(SIGNED_TOKEN_COOKIE_NAME, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export async function requireAuth(
  request: NextRequest
): Promise<{ user: StoredAuthUser } | { errorResponse: NextResponse }> {
  const user = await getSessionUserFromRequest(request);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in to continue.' },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireRole(
  request: NextRequest,
  allowedRoles: AuthUserRole[]
): Promise<{ user: StoredAuthUser } | { errorResponse: NextResponse }> {
  const auth = await requireAuth(request);
  if ('errorResponse' in auth) return auth;
  if (!allowedRoles.includes(auth.user.role)) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: insufficient permissions.' },
        { status: 403 }
      ),
    };
  }
  return auth;
}
