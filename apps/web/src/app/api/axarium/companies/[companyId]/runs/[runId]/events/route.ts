// /api/axarium/companies/[companyId]/runs/[runId]/events — list / append events.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { addRunEvent, listRunEvents } from "@/lib/axarium/runs";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createRunEventSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; runId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, runId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { events: await listRunEvents(prisma, companyId, runId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, runId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createRunEventSchema.parse(await readJson(req));
    return addRunEvent(prisma, companyId, runId, input);
  });
}
