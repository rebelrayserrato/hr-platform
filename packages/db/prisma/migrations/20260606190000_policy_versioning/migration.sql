-- Policy versioning with audience targeting (RAYAAAA-14).
--
-- Adds three tenant-scoped tables (policies, policy_versions, assignments),
-- each with the standard RLS isolation policy keyed on `app.current_org`
-- (ADR 0003), matching the init migration.
--
-- IMMUTABILITY (audit basis): published policy_versions are append-only. Beyond
-- the app layer never exposing an edit/delete path, we install a BEFORE
-- UPDATE/DELETE trigger that raises unconditionally. This makes a published
-- version byte-for-byte permanent even against a raw connection, which is what
-- makes a downstream acknowledgement defensible. Corrections require a new
-- version row.

-- CreateEnum
CREATE TYPE "PolicyContentType" AS ENUM ('PDF', 'RICH_TEXT');

-- CreateEnum
CREATE TYPE "AudienceType" AS ENUM ('ALL', 'DEPARTMENT', 'LOCATION');

-- CreateTable
CREATE TABLE "policies" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_versions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "contentType" "PolicyContentType" NOT NULL,
    "body" TEXT,
    "pdfData" BYTEA,
    "pdfFilename" TEXT,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedBy" TEXT,

    CONSTRAINT "policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "policyVersionId" TEXT NOT NULL,
    "audienceType" "AudienceType" NOT NULL,
    "audienceValue" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "policies_organizationId_idx" ON "policies"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "policies_organizationId_name_key" ON "policies"("organizationId", "name");

-- CreateIndex
CREATE INDEX "policy_versions_organizationId_idx" ON "policy_versions"("organizationId");

-- CreateIndex
CREATE INDEX "policy_versions_policyId_idx" ON "policy_versions"("policyId");

-- CreateIndex
CREATE UNIQUE INDEX "policy_versions_policyId_versionNumber_key" ON "policy_versions"("policyId", "versionNumber");

-- CreateIndex
CREATE INDEX "assignments_organizationId_idx" ON "assignments"("organizationId");

-- CreateIndex
CREATE INDEX "assignments_policyVersionId_idx" ON "assignments"("policyVersionId");

-- AddForeignKey
ALTER TABLE "policies" ADD CONSTRAINT "policies_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "policies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_policyVersionId_fkey" FOREIGN KEY ("policyVersionId") REFERENCES "policy_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Row-Level Security (tenant isolation) — same pattern as the init migration.
-- ---------------------------------------------------------------------------

-- policies
ALTER TABLE "policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "policies" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "policies"
    USING ("organizationId" = current_setting('app.current_org', true))
    WITH CHECK ("organizationId" = current_setting('app.current_org', true));

-- policy_versions
ALTER TABLE "policy_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "policy_versions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "policy_versions"
    USING ("organizationId" = current_setting('app.current_org', true))
    WITH CHECK ("organizationId" = current_setting('app.current_org', true));

-- assignments
ALTER TABLE "assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "assignments"
    USING ("organizationId" = current_setting('app.current_org', true))
    WITH CHECK ("organizationId" = current_setting('app.current_org', true));

-- ---------------------------------------------------------------------------
-- Append-only immutability for published policy versions.
-- ---------------------------------------------------------------------------
-- Raises on ANY update or delete of a policy_versions row, for every role
-- (the trigger is not subject to row visibility and fires before RLS-allowed
-- writes commit). A correction must be published as a NEW version. This is the
-- DB-layer backstop behind the app layer, which exposes no edit/delete path.
CREATE OR REPLACE FUNCTION "policy_versions_immutable"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'policy_versions are append-only: % is not permitted (corrections require a new version)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "policy_versions_no_update"
    BEFORE UPDATE ON "policy_versions"
    FOR EACH ROW EXECUTE FUNCTION "policy_versions_immutable"();

CREATE TRIGGER "policy_versions_no_delete"
    BEFORE DELETE ON "policy_versions"
    FOR EACH ROW EXECUTE FUNCTION "policy_versions_immutable"();
