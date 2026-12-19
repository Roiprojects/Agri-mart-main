import { devDb } from '@/lib/dev-db';

export interface SyncedFarmerAccount {
  id: string;
  username: string;
  name: string;
  mobile: string;
  password: string;
  email?: string;
  updatedAt: string;
}

/**
 * Syncs a user's real sign-up / login ID and password into devDb.farmerLoginAccounts
 * and updates any matching POP records so the Procurement Backend displays real credentials
 * instead of fallback Farmer@XXXX passwords.
 */
export function syncFarmerLoginAccount(input: {
  id?: string;
  username?: string;
  name?: string;
  mobile?: string;
  password?: string;
  email?: string;
}): SyncedFarmerAccount {
  const raw = devDb.getRawData() as any;
  if (!Array.isArray(raw.farmerLoginAccounts)) {
    raw.farmerLoginAccounts = [];
  }
  const accounts: SyncedFarmerAccount[] = raw.farmerLoginAccounts;
  const cleanPhone = String(input.mobile || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = String(input.email || '').trim().toLowerCase();
  const rawUsername = String(input.username || cleanPhone || cleanEmail || input.name || '').trim();
  const lowerUsername = rawUsername.toLowerCase();
  const cleanPassword = String(input.password || '').trim();

  const existingIdx = accounts.findIndex(
    (a) =>
      (input.id && a.id === input.id) ||
      (cleanPhone && a.mobile === cleanPhone) ||
      (cleanEmail && String(a.email || '').trim().toLowerCase() === cleanEmail) ||
      (lowerUsername && String(a.username || '').toLowerCase() === lowerUsername)
  );

  const now = new Date().toISOString();
  let result: SyncedFarmerAccount;

  if (existingIdx >= 0) {
    const prev = accounts[existingIdx];
    result = {
      ...prev,
      id: input.id || prev.id,
      username: rawUsername || prev.username,
      name: String(input.name || prev.name || rawUsername).trim(),
      mobile: cleanPhone || prev.mobile,
      password: cleanPassword || prev.password,
      email: cleanEmail || prev.email,
      updatedAt: now,
    };
    accounts[existingIdx] = result;
  } else {
    result = {
      id: input.id || `usr-${cleanPhone || Date.now()}`,
      username: rawUsername || cleanPhone || 'farmer',
      name: String(input.name || rawUsername || 'Farmer').trim(),
      mobile: cleanPhone,
      password: cleanPassword || `Farmer@${cleanPhone.slice(-4) || '1234'}`,
      email: cleanEmail,
      updatedAt: now,
    };
    accounts.unshift(result);
  }

  // Also update any existing POP records matching this farmer's userId, mobile, or email
  if (Array.isArray(raw.popForms)) {
    raw.popForms.forEach((rec: any) => {
      const recPhone = String(rec.mobileNumber || '').replace(/\D/g, '').slice(-10);
      const recEmail = String(rec.emailId || '').trim().toLowerCase();
      const matches =
        (result.id && rec.userId === result.id) ||
        (cleanPhone && recPhone === cleanPhone) ||
        (cleanEmail && recEmail === cleanEmail);
      if (matches) {
        rec.loginUsername = result.username || rec.loginUsername;
        if (cleanPassword) {
          rec.loginPassword = cleanPassword;
        }
      }
    });
  }

  devDb.save();
  return result;
}
