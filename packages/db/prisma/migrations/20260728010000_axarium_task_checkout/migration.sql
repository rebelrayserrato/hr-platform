-- Wave 1B (RAYAAAA-330): cooperative task checkout lock on ax_issues.
-- Additive only — two nullable columns + a lookup index. No data migration.

-- AlterTable
ALTER TABLE "ax_issues" ADD COLUMN     "checkedOutAt" TIMESTAMP(3),
ADD COLUMN     "checkedOutByAgentId" TEXT;

-- CreateIndex
CREATE INDEX "ax_issues_checkedOutByAgentId_idx" ON "ax_issues"("checkedOutByAgentId");
