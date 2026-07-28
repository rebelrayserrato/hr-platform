// The Prisma surface the Axarium services depend on.
//
// Services take an `AxDb` rather than importing the singleton directly, so the
// company-scoping logic is unit-testable with a mock client (no live Postgres).
// The real `prisma` from `@hr/db` satisfies this structurally.
import type { PrismaClient } from "@hr/db";

export type AxDb = Pick<
  PrismaClient,
  | "axCompany"
  | "axMembership"
  | "axAgent"
  | "axIssue"
  | "axComment"
  | "axRun"
  | "axRunEvent"
  | "axCostEvent"
  | "axApproval"
  | "axActivityEvent"
  | "axGoal"
  | "axProject"
  | "axRoutine"
  | "axSkill"
  | "axArtifact"
> & {
  $transaction: PrismaClient["$transaction"];
};

/**
 * The client surface available INSIDE a `$transaction` callback: the same model
 * delegates, but without a nested `$transaction`. Services that run inside a
 * transaction should type their helpers against this.
 */
export type AxTx = Omit<AxDb, "$transaction">;
