-- Acknowledgement flow + append-only audit record (RAYAAAA-22).
--
-- Adds two tenant-scoped tables and one column:
--   - acknowledgements: the immutable record that an employee affirmed a
--     specific, immutable policy_version (who × version × server timestamp ×
--     typed name + checkbox × captured IP/user-agent). One per (employee,
--     version).
--   - audit_logs: append-only event stream (assign/view/acknowledge/export).
--   - onboarding_tasks.policyVersionId: links a checklist item to a policy
--     version so "Acknowledge: <policy>" completes only on a captured ack.
--
-- IMMUTABILITY (audit basis): both new tables are append-only. Beyond the data
-- layer never exposing an edit/delete path, a BEFORE UPDATE/DELETE trigger
-- raises unconditionally — so an acknowledgement or audit row cannot be altered
-- or removed even via a raw connection. This is the product's defensibility
-- value. Each table also carries the standard RLS isolation policy (ADR 0003).

-- CreateEnum
CREATE TYPE "AuditEventType" AS ENUM ('ASSIGN', 'VIEW', 'ACKNOWLEDGE', 'EXPORT');

-- AlterTable: link an onboarding task to a policy version (nullable).
ALTER TABLE "onboarding_tasks" ADD COLUMN "policyVersionId" TEXT;

-- CreateTable
CREATE TABLE "acknowledgements" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "policyVersionId" TEXT NOT NULL,
    "acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "typedName" TEXT NOT NULL,
    "affirmed" BOOLEAN NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "acknowledgements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventType" "AuditEventType" NOT NULL,
    "actorEmail" TEXT,
    "employeeId" TEXT,
    "policyVersionId" TEXT,
    "acknowledgementId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "acknowledgements_organizationId_idx" ON "acknowledgements"("organizationId");
CREATE INDEX "acknowledgements_policyVersionId_idx" ON "acknowledgements"("policyVersionId");
CREATE UNIQUE INDEX "acknowledgements_employeeId_policyVersionId_key" ON "acknowledgements"("employeeId", "policyVersionId");

-- CreateIndex
CREATE INDEX "audit_logs_organizationId_idx" ON "audit_logs"("organizationId");
CREATE INDEX "audit_logs_organizationId_eventType_idx" ON "audit_logs"("organizationId", "eventType");
CREATE INDEX "audit_logs_policyVersionId_idx" ON "audit_logs"("policyVersionId");

-- CreateIndex
CREATE INDEX "onboarding_tasks_policyVersionId_idx" ON "onboarding_tasks"("policyVersionId");
CREATE UNIQUE INDEX "onboarding_tasks_employeeId_policyVersionId_key" ON "onboarding_tasks"("employeeId", "policyVersionId");

-- AddForeignKey
ALTER TABLE "onboarding_tasks" ADD CONSTRAINT "onboarding_tasks_policyVersionId_fkey" FOREIGN KEY ("policyVersionId") REFERENCES "policy_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "acknowledgements" ADD CONSTRAINT "acknowledgements_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "acknowledgements" ADD CONSTRAINT "acknowledgements_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "acknowledgements" ADD CONSTRAINT "acknowledgements_policyVersionId_fkey" FOREIGN KEY ("policyVersionId") REFERENCES "policy_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Row-Level Security (tenant isolation) — same pattern as prior migrations.
-- ---------------------------------------------------------------------------

-- acknowledgements
ALTER TABLE "acknowledgements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "acknowledgements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "acknowledgements"
    USING ("organizationId" = current_setting('app.current_org', true))
    WITH CHECK ("organizationId" = current_setting('app.current_org', true));

-- audit_logs
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "audit_logs"
    USING ("organizationId" = current_setting('app.current_org', true))
    WITH CHECK ("organizationId" = current_setting('app.current_org', true));

-- ---------------------------------------------------------------------------
-- Append-only immutability for acknowledgements and audit logs.
-- ---------------------------------------------------------------------------
-- Raises on ANY update or delete, for every role (the trigger fires before
-- RLS-allowed writes commit and is not subject to row visibility). A correction
-- is a new row, never an edit. This is the DB-layer backstop behind the data
-- layer, which exposes no edit/delete path for either table.
CREATE OR REPLACE FUNCTION "append_only_guard"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '% is append-only: % is not permitted', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "acknowledgements_no_update"
    BEFORE UPDATE ON "acknowledgements"
    FOR EACH ROW EXECUTE FUNCTION "append_only_guard"();
CREATE TRIGGER "acknowledgements_no_delete"
    BEFORE DELETE ON "acknowledgements"
    FOR EACH ROW EXECUTE FUNCTION "append_only_guard"();

CREATE TRIGGER "audit_logs_no_update"
    BEFORE UPDATE ON "audit_logs"
    FOR EACH ROW EXECUTE FUNCTION "append_only_guard"();
CREATE TRIGGER "audit_logs_no_delete"
    BEFORE DELETE ON "audit_logs"
    FOR EACH ROW EXECUTE FUNCTION "append_only_guard"();
