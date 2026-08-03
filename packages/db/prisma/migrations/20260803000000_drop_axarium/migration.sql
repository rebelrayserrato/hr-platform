-- RAYAAAA-352: Delete the Axarium control-plane module.
--
-- The Axarium schema (added in 20260728000000_axarium_schema and extended in
-- 20260728010000_axarium_task_checkout) is removed entirely. Those two forward
-- migrations were deleted from the migrations directory; this migration drops
-- every object they created so any database that already applied them is cleaned
-- up on the next `prisma migrate deploy`.
--
-- All statements are idempotent (IF EXISTS) so this is safe on a fresh database
-- that never had the Axarium tables. Ax* tables carry no RLS policies, triggers,
-- or functions, and no HR-tenancy table references them, so CASCADE only touches
-- Axarium's own foreign keys.

DROP TABLE IF EXISTS "ax_artifacts" CASCADE;
DROP TABLE IF EXISTS "ax_skills" CASCADE;
DROP TABLE IF EXISTS "ax_routines" CASCADE;
DROP TABLE IF EXISTS "ax_projects" CASCADE;
DROP TABLE IF EXISTS "ax_goals" CASCADE;
DROP TABLE IF EXISTS "ax_activity_events" CASCADE;
DROP TABLE IF EXISTS "ax_approvals" CASCADE;
DROP TABLE IF EXISTS "ax_cost_events" CASCADE;
DROP TABLE IF EXISTS "ax_run_events" CASCADE;
DROP TABLE IF EXISTS "ax_runs" CASCADE;
DROP TABLE IF EXISTS "ax_comments" CASCADE;
DROP TABLE IF EXISTS "ax_issues" CASCADE;
DROP TABLE IF EXISTS "ax_agents" CASCADE;
DROP TABLE IF EXISTS "ax_memberships" CASCADE;
DROP TABLE IF EXISTS "ax_companies" CASCADE;

DROP TYPE IF EXISTS "AxApprovalStatus";
DROP TYPE IF EXISTS "AxRunStatus";
DROP TYPE IF EXISTS "AxActorType";
DROP TYPE IF EXISTS "AxIssuePriority";
DROP TYPE IF EXISTS "AxIssueStatus";
DROP TYPE IF EXISTS "AxAgentStatus";
DROP TYPE IF EXISTS "AxCompanyStatus";
DROP TYPE IF EXISTS "AxMembershipRole";
