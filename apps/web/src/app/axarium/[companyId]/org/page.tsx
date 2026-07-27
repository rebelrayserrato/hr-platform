// Organizational chart — tree of reporting relationships. The hierarchy is
// built server-side (company-isolated) and rendered by an interactive client
// tree that supports expand/collapse and "Add subordinate".
import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

import { prisma } from "@hr/db";

import { getOrgChart } from "@/lib/axarium/orgchart";
import { OrgTree } from "./OrgTree";

export const dynamic = "force-dynamic";

function countNodes(nodes: Awaited<ReturnType<typeof getOrgChart>>): number {
  return nodes.reduce((n, node) => n + 1 + countNodes(node.directReports), 0);
}

export default async function OrgPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;
  const tree = await getOrgChart(prisma, companyId);
  const total = countNodes(tree);

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>
            Organization
          </h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            {total} agent{total !== 1 ? "s" : ""} — reporting hierarchy
          </p>
        </div>
        <Link
          href={`/axarium/${companyId}/agents/new`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            background: "#111827",
            color: "#fff",
            padding: "0.5rem 1rem",
            borderRadius: 6,
            textDecoration: "none",
            fontWeight: 500,
            fontSize: "0.875rem",
          }}
        >
          <Plus size={16} /> Add agent
        </Link>
      </div>

      {total === 0 ? (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 8,
            padding: "3rem",
            textAlign: "center",
            color: "#9ca3af",
          }}
        >
          No agents yet.{" "}
          <Link href={`/axarium/${companyId}/agents/new`} style={{ color: "#2563eb" }}>
            Add one
          </Link>
          .
        </div>
      ) : (
        <OrgTree tree={tree} companyId={companyId} />
      )}
    </div>
  );
}
