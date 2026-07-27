// /api/axarium/companies/[companyId] — get / update a single company.
import { prisma } from "@hr/db";

import { getCompany, updateCompany } from "@/lib/axarium/companies";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { updateCompanySchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    return getCompany(prisma, companyId, principal);
  });
}

export function PATCH(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    const input = updateCompanySchema.parse(await readJson(req));
    return updateCompany(prisma, companyId, principal, input);
  });
}
