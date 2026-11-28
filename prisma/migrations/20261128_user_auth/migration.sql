-- PostgreSQL Migration for Complete User Authentication System
-- Tables: auth_users, password_reset_tokens, user_sessions, email_verification_tokens

CREATE TYPE "AuthRole" AS ENUM ('ADMIN', 'EMPLOYEE', 'CUSTOMER');
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION');

CREATE TABLE IF NOT EXISTS "auth_users" (
  "id" TEXT PRIMARY KEY,
  "full_name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "mobile_number" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "role" "AuthRole" NOT NULL DEFAULT 'CUSTOMER',
  "email_verified" BOOLEAN NOT NULL DEFAULT FALSE,
  "account_status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_auth_users_email" ON "auth_users"("email");
CREATE INDEX IF NOT EXISTS "idx_auth_users_role" ON "auth_users"("role");

CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "auth_users"("id") ON DELETE CASCADE,
  "token_hash" TEXT NOT NULL UNIQUE,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_password_reset_user" ON "password_reset_tokens"("user_id");
CREATE INDEX IF NOT EXISTS "idx_password_reset_token_hash" ON "password_reset_tokens"("token_hash");

CREATE TABLE IF NOT EXISTS "user_sessions" (
  "session_id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "auth_users"("id") ON DELETE CASCADE,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_user_sessions_user" ON "user_sessions"("user_id");
CREATE INDEX IF NOT EXISTS "idx_user_sessions_expires" ON "user_sessions"("expires_at");

CREATE TABLE IF NOT EXISTS "email_verification_tokens" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "auth_users"("id") ON DELETE CASCADE,
  "token_hash" TEXT NOT NULL UNIQUE,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_email_verification_user" ON "email_verification_tokens"("user_id");
