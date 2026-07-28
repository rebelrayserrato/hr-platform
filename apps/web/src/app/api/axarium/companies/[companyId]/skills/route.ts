// /api/axarium/companies/[companyId]/skills — list / create skills.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listSkills, createSkill } from "@/lib/axarium/skills";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createSkillSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { skills: await listSkills(prisma, companyId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createSkillSchema.parse(await readJson(req));
    return createSkill(prisma, companyId, input);
  });
}
