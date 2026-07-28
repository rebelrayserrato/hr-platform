// /api/axarium/companies/[companyId]/activity — list activity events.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listActivity } from "@/lib/axarium/activity";
import { resolvePrincipal, runHandler } from "@/lib/axarium/http";
import type { AxActorType } from "@hr/db";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    const actorType = url.searchParams.get("actorType") as AxActorType | null;
    const objectType = url.searchParams.get("objectType") ?? undefined;
    const since = url.searchParams.get("since");
    return {
      activity: await listActivity(prisma, companyId, {
        actorType: actorType ?? undefined,
        objectType,
        since: since ? new Date(since) : undefined,
        limit: 100,
      }),
    };
  });
}
