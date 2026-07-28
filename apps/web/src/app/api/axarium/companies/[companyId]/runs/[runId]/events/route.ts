// /api/axarium/companies/[companyId]/runs/[runId]/events — list / append events.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { addRunEvent, listRunEvents } from "@/lib/axarium/runs";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createRunEventSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; runId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, runId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    const afterSeqRaw = url.searchParams.get("afterSeq");
    const afterSeq = afterSeqRaw != null ? parseInt(afterSeqRaw, 10) : undefined;
    const [events, run] = await Promise.all([
      listRunEvents(prisma, companyId, runId, afterSeq),
      prisma.axRun.findFirst({ where: { id: runId, companyId }, select: { status: true, error: true, finishedAt: true } }),
    ]);
    return { events, runStatus: run?.status ?? null, error: run?.error ?? null, finishedAt: run?.finishedAt ?? null };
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
