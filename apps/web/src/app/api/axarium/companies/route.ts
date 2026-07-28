// /api/axarium/companies — list companies the caller belongs to, create a new
// company (creator becomes its instance_admin).
import { prisma } from "@hr/db";

import { createCompany, listCompanies } from "@/lib/axarium/companies";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createCompanySchema } from "@/lib/axarium/validation";

export function GET() {
  return runHandler(async () => {
    const principal = await resolvePrincipal();
    return { companies: await listCompanies(prisma, principal) };
  });
}

export function POST(req: Request) {
  return runHandler(async () => {
    const principal = await resolvePrincipal();
    const input = createCompanySchema.parse(await readJson(req));
    return createCompany(prisma, principal, input);
  });
}
