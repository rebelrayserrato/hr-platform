-- Axarium multi-company control plane schema (RAYAAAA-326).
--
-- Fully ADDITIVE: creates the ax_* table family and Ax* enums for the
-- Axarium module. Does NOT touch any existing HR platform table.
--
-- Tenancy note (ADR-0005): Axarium isolation is enforced at the APPLICATION
-- layer via companyId (see apps/web/src/lib/axarium/authz.ts), NOT via
-- Postgres RLS like the HR Organization axis (ADR-0003). Hence no RLS
-- policies are attached to ax_* tables here.
--
-- Generated from prisma schema via 'prisma migrate diff' to give the
-- production deploy pipeline (prisma migrate deploy) a real migration for
-- the schema that dev had only applied via 'prisma db push'.

-- CreateEnum
CREATE TYPE "AxMembershipRole" AS ENUM ('instance_admin', 'board', 'member', 'viewer');

-- CreateEnum
CREATE TYPE "AxCompanyStatus" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "AxAgentStatus" AS ENUM ('draft', 'active', 'idle', 'paused', 'budget_paused', 'error', 'terminated');

-- CreateEnum
CREATE TYPE "AxIssueStatus" AS ENUM ('backlog', 'todo', 'in_progress', 'in_review', 'done', 'blocked', 'cancelled');

-- CreateEnum
CREATE TYPE "AxIssuePriority" AS ENUM ('critical', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "AxActorType" AS ENUM ('user', 'agent', 'system');

-- CreateEnum
CREATE TYPE "AxRunStatus" AS ENUM ('queued', 'running', 'succeeded', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "AxApprovalStatus" AS ENUM ('pending', 'approved', 'rejected', 'cancelled');

-- CreateTable
CREATE TABLE "ax_companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "issuePrefix" TEXT NOT NULL,
    "description" TEXT,
    "mission" TEXT,
    "status" "AxCompanyStatus" NOT NULL DEFAULT 'active',
    "iconConfig" JSONB,
    "issueSeq" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_memberships" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "AxMembershipRole" NOT NULL DEFAULT 'member',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ax_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_agents" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "responsibilities" TEXT,
    "status" "AxAgentStatus" NOT NULL DEFAULT 'draft',
    "managerAgentId" TEXT,
    "adapterType" TEXT NOT NULL,
    "adapterConfig" JSONB,
    "monthlyBudget" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "heartbeatEnabled" BOOLEAN NOT NULL DEFAULT false,
    "heartbeatSchedule" TEXT,
    "concurrencyLimit" INTEGER NOT NULL DEFAULT 1,
    "lastHeartbeatAt" TIMESTAMP(3),
    "lastActiveAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "terminatedAt" TIMESTAMP(3),

    CONSTRAINT "ax_agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_issues" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "AxIssueStatus" NOT NULL DEFAULT 'todo',
    "priority" "AxIssuePriority" NOT NULL DEFAULT 'medium',
    "assigneeAgentId" TEXT,
    "creatorType" "AxActorType" NOT NULL,
    "creatorId" TEXT,
    "projectId" TEXT,
    "goalId" TEXT,
    "parentIssueId" TEXT,
    "dueAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_comments" (
    "id" TEXT NOT NULL,
    "issueId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "authorType" "AxActorType" NOT NULL,
    "authorId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "editedAt" TIMESTAMP(3),

    CONSTRAINT "ax_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_runs" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "agentId" TEXT,
    "issueId" TEXT,
    "status" "AxRunStatus" NOT NULL DEFAULT 'queued',
    "trigger" TEXT,
    "triggerType" TEXT,
    "triggerId" TEXT,
    "sessionId" TEXT,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "input" JSONB,
    "output" JSONB,
    "usage" JSONB,
    "cost" DECIMAL(12,4),
    "error" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_run_events" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ax_run_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_cost_events" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "agentId" TEXT,
    "runId" TEXT,
    "amount" DECIMAL(12,4) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "kind" TEXT,
    "quantity" DECIMAL(16,4),
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ax_cost_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_approvals" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "status" "AxApprovalStatus" NOT NULL DEFAULT 'pending',
    "type" TEXT NOT NULL,
    "requestedByType" "AxActorType" NOT NULL,
    "requestedById" TEXT,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "payload" JSONB,
    "decidedByType" "AxActorType",
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_activity_events" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "actorType" "AxActorType" NOT NULL,
    "actorId" TEXT,
    "verb" TEXT NOT NULL,
    "objectType" TEXT,
    "objectId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ax_activity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_goals" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "parentGoalId" TEXT,
    "ownerAgentId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "targetValue" DOUBLE PRECISION,
    "currentValue" DOUBLE PRECISION,
    "unit" TEXT,
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_projects" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key" TEXT,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "leadAgentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "ax_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_routines" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "ownerAgentId" TEXT,
    "schedule" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "template" JSONB,
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_routines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_skills" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "content" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ax_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ax_artifacts" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "agentId" TEXT,
    "runId" TEXT,
    "issueId" TEXT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'document',
    "mimeType" TEXT,
    "storageLocation" TEXT,
    "size" INTEGER,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ax_artifacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ax_companies_issuePrefix_key" ON "ax_companies"("issuePrefix");

-- CreateIndex
CREATE INDEX "ax_memberships_userId_idx" ON "ax_memberships"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ax_memberships_companyId_userId_key" ON "ax_memberships"("companyId", "userId");

-- CreateIndex
CREATE INDEX "ax_agents_companyId_idx" ON "ax_agents"("companyId");

-- CreateIndex
CREATE INDEX "ax_agents_managerAgentId_idx" ON "ax_agents"("managerAgentId");

-- CreateIndex
CREATE UNIQUE INDEX "ax_agents_companyId_slug_key" ON "ax_agents"("companyId", "slug");

-- CreateIndex
CREATE INDEX "ax_issues_companyId_idx" ON "ax_issues"("companyId");

-- CreateIndex
CREATE INDEX "ax_issues_companyId_status_idx" ON "ax_issues"("companyId", "status");

-- CreateIndex
CREATE INDEX "ax_issues_assigneeAgentId_idx" ON "ax_issues"("assigneeAgentId");

-- CreateIndex
CREATE INDEX "ax_issues_parentIssueId_idx" ON "ax_issues"("parentIssueId");

-- CreateIndex
CREATE UNIQUE INDEX "ax_issues_companyId_identifier_key" ON "ax_issues"("companyId", "identifier");

-- CreateIndex
CREATE INDEX "ax_comments_issueId_idx" ON "ax_comments"("issueId");

-- CreateIndex
CREATE INDEX "ax_comments_companyId_idx" ON "ax_comments"("companyId");

-- CreateIndex
CREATE INDEX "ax_runs_companyId_idx" ON "ax_runs"("companyId");

-- CreateIndex
CREATE INDEX "ax_runs_companyId_agentId_idx" ON "ax_runs"("companyId", "agentId");

-- CreateIndex
CREATE INDEX "ax_run_events_runId_seq_idx" ON "ax_run_events"("runId", "seq");

-- CreateIndex
CREATE INDEX "ax_run_events_companyId_idx" ON "ax_run_events"("companyId");

-- CreateIndex
CREATE INDEX "ax_cost_events_companyId_idx" ON "ax_cost_events"("companyId");

-- CreateIndex
CREATE INDEX "ax_cost_events_companyId_agentId_idx" ON "ax_cost_events"("companyId", "agentId");

-- CreateIndex
CREATE INDEX "ax_approvals_companyId_idx" ON "ax_approvals"("companyId");

-- CreateIndex
CREATE INDEX "ax_approvals_companyId_status_idx" ON "ax_approvals"("companyId", "status");

-- CreateIndex
CREATE INDEX "ax_activity_events_companyId_idx" ON "ax_activity_events"("companyId");

-- CreateIndex
CREATE INDEX "ax_activity_events_companyId_objectType_objectId_idx" ON "ax_activity_events"("companyId", "objectType", "objectId");

-- CreateIndex
CREATE INDEX "ax_goals_companyId_idx" ON "ax_goals"("companyId");

-- CreateIndex
CREATE INDEX "ax_goals_companyId_status_idx" ON "ax_goals"("companyId", "status");

-- CreateIndex
CREATE INDEX "ax_projects_companyId_idx" ON "ax_projects"("companyId");

-- CreateIndex
CREATE INDEX "ax_projects_companyId_status_idx" ON "ax_projects"("companyId", "status");

-- CreateIndex
CREATE INDEX "ax_routines_companyId_idx" ON "ax_routines"("companyId");

-- CreateIndex
CREATE INDEX "ax_skills_companyId_idx" ON "ax_skills"("companyId");

-- CreateIndex
CREATE INDEX "ax_artifacts_companyId_idx" ON "ax_artifacts"("companyId");

-- CreateIndex
CREATE INDEX "ax_artifacts_companyId_agentId_idx" ON "ax_artifacts"("companyId", "agentId");

-- AddForeignKey
ALTER TABLE "ax_memberships" ADD CONSTRAINT "ax_memberships_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_agents" ADD CONSTRAINT "ax_agents_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_agents" ADD CONSTRAINT "ax_agents_managerAgentId_fkey" FOREIGN KEY ("managerAgentId") REFERENCES "ax_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_issues" ADD CONSTRAINT "ax_issues_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_issues" ADD CONSTRAINT "ax_issues_assigneeAgentId_fkey" FOREIGN KEY ("assigneeAgentId") REFERENCES "ax_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_issues" ADD CONSTRAINT "ax_issues_parentIssueId_fkey" FOREIGN KEY ("parentIssueId") REFERENCES "ax_issues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_comments" ADD CONSTRAINT "ax_comments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_comments" ADD CONSTRAINT "ax_comments_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "ax_issues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_runs" ADD CONSTRAINT "ax_runs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_run_events" ADD CONSTRAINT "ax_run_events_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_run_events" ADD CONSTRAINT "ax_run_events_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ax_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_cost_events" ADD CONSTRAINT "ax_cost_events_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_approvals" ADD CONSTRAINT "ax_approvals_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_activity_events" ADD CONSTRAINT "ax_activity_events_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_goals" ADD CONSTRAINT "ax_goals_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_goals" ADD CONSTRAINT "ax_goals_parentGoalId_fkey" FOREIGN KEY ("parentGoalId") REFERENCES "ax_goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_projects" ADD CONSTRAINT "ax_projects_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_routines" ADD CONSTRAINT "ax_routines_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_skills" ADD CONSTRAINT "ax_skills_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ax_artifacts" ADD CONSTRAINT "ax_artifacts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "ax_companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

