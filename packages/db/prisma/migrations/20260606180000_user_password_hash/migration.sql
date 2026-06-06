-- RAYAAAA-37: production credential auth.
-- Add a nullable password hash to the global `users` identity table. Stores an
-- scrypt hash only (see @hr/db password.ts); never a plaintext password.
-- Nullable so existing/provisioned and future IdP/SSO users need no value; the
-- credential provider rejects login when it is null.
ALTER TABLE "users" ADD COLUMN "passwordHash" TEXT;
