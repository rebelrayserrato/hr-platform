// /api/axarium/companies/[companyId]/routines — list / create routines.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listRoutines, createRoutine } from "@/lib/axarium/routines";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createRoutineSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { routines: await listRoutines(prisma, companyId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createRoutineSchema.parse(await readJson(req));
    return createRoutine(prisma, companyId, input);
  });
}
