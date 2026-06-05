-- Create the least-privilege application role used by the API server.
-- This role is subject to RLS (it is not a superuser), which is what enforces
-- tenant isolation in production and integration tests.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hr_app') THEN
    CREATE ROLE hr_app WITH LOGIN PASSWORD 'hr_app';
  END IF;
END
$$;

-- Schema + sequence access
GRANT CONNECT ON DATABASE hr_platform TO hr_app;
GRANT USAGE ON SCHEMA public TO hr_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO hr_app;

-- Table-level DML grants for all current tenant-scoped tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  organizations, users, memberships, employees, onboarding_tasks
TO hr_app;

-- Ensure future sequences/tables are also accessible.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO hr_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hr_app;
