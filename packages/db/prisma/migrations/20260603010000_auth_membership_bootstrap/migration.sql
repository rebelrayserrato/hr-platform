-- Auth bootstrap: read a single user's memberships before any org context.
--
-- The tenant_isolation policy on "memberships" (see the init migration) gates
-- every row on the `app.current_org` session variable and fails closed. That is
-- correct for tenant-scoped traffic, but it makes login impossible: to resolve
-- which organizations a user belongs to we must read "memberships" *before* we
-- know any `organizationId`.
--
-- This adds a second, additive policy. PostgreSQL OR-combines permissive
-- policies, so this widens read access without weakening tenant_isolation. It is
-- deliberately minimal:
--   * SELECT only — grants no INSERT/UPDATE/DELETE.
--   * Scoped to the asserted user via `app.auth_user`, so a session can only
--     ever read the membership rows for the user id it sets — never another
--     user's, and never all rows.
-- The @hr/db `membershipsForUser` helper is the only caller; it sets
-- `app.auth_user` transaction-locally (SET LOCAL semantics) and reads read-only.
--
-- Security-sensitive (auth + tenant isolation): flag for review before merge.

CREATE POLICY "auth_bootstrap_read" ON "memberships"
    FOR SELECT
    USING ("userId" = current_setting('app.auth_user', true));
