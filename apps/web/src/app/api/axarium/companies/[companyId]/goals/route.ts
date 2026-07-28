// /api/axarium/companies/[companyId]/goals — list / create goals.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listGoals, createGoal } from "@/lib/axarium/goals";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createGoalSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { goals: await listGoals(prisma, companyId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const raw = createGoalSchema.parse(await readJson(req));
    return createGoal(prisma, companyId, {
      ...raw,
      dueAt: raw.dueAt ? new Date(raw.dueAt) : undefined,
    });
  });
}
