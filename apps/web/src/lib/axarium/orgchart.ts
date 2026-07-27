// Org-chart service. Builds the reporting hierarchy for a company as a forest
// of trees via an application-level pass over the company's agents.
//
// Company isolation is structural: we only load `companyId`'s agents, so a
// `managerAgentId` that points at another company (or a deleted agent) simply
// does not resolve and the node surfaces as a root rather than leaking or
// linking across companies.
import type { AxDb } from "./client";

export interface OrgChartNode {
  id: string;
  name: string;
  title: string | null;
  status: string;
  adapterType: string;
  managerAgentId: string | null;
  directReports: OrgChartNode[];
}

export async function getOrgChart(
  db: AxDb,
  companyId: string,
): Promise<OrgChartNode[]> {
  const agents = await db.axAgent.findMany({
    where: { companyId },
    select: {
      id: true,
      name: true,
      title: true,
      status: true,
      adapterType: true,
      managerAgentId: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const byId = new Map<string, OrgChartNode>();
  for (const a of agents) {
    byId.set(a.id, { ...a, status: a.status, directReports: [] });
  }

  const roots: OrgChartNode[] = [];
  for (const a of agents) {
    const node = byId.get(a.id)!;
    const parent = a.managerAgentId ? byId.get(a.managerAgentId) : undefined;
    if (parent) {
      parent.directReports.push(node);
    } else {
      // No manager, or a manager outside this company (isolation) -> root.
      roots.push(node);
    }
  }
  return roots;
}
