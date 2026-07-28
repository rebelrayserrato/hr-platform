// /api/axarium/companies/[companyId]/projects — list / create projects.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listProjects, createProject } from "@/lib/axarium/projects";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createProjectSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { projects: await listProjects(prisma, companyId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createProjectSchema.parse(await readJson(req));
    return createProject(prisma, companyId, input);
  });
}
