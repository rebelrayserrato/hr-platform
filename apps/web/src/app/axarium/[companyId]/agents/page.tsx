// Axarium agents list page.
import Link from "next/link";
import { Plus, Circle } from "lucide-react";

import { prisma } from "@hr/db";

import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

const statusColor: Record<string, { dot: string; label: string }> = {
  draft:      { dot: "#9ca3af", label: "Draft" },
  active:     { dot: "#16a34a", label: "Active" },
  paused:     { dot: "#ca8a04", label: "Paused" },
  terminated: { dot: "#dc2626", label: "Terminated" },
};

export default async function AgentsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;
  const agents = await listAgents(prisma, companyId);
  const agentMap = new Map(agents.map(a => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Agents</h1>
        <Link href={`/axarium/${companyId}/agents/new`} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#111827", color: "#fff", padding: "0.5rem 1rem", borderRadius: 6, textDecoration: "none", fontWeight: 500, fontSize: "0.875rem" }}>
          <Plus size={16} /> New agent
        </Link>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {agents.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}>
            No agents yet.{" "}
            <Link href={`/axarium/${companyId}/agents/new`} style={{ color: "#2563eb" }}>Add one</Link>.
          </div>
        ) : (
          agents.map((agent, i) => {
            const sc = statusColor[agent.status] ?? { dot: "#9ca3af", label: "Draft" };
            const manager = agent.managerAgentId ? agentMap.get(agent.managerAgentId) : null;
            return (
              <Link
                key={agent.id}
                href={`/axarium/${companyId}/agents/${agent.id}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "0.875rem 1.25rem",
                  borderBottom: i < agents.length - 1 ? "1px solid #f3f4f6" : "none",
                  textDecoration: "none",
                  color: "#111827",
                }}
              >
                {/* Avatar */}
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.9rem", flexShrink: 0, color: "#374151" }}>
                  {agent.name[0]?.toUpperCase()}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{agent.name}</div>
                  {agent.title && <div style={{ color: "#6b7280", fontSize: "0.78rem", marginTop: 1 }}>{agent.title}</div>}
                </div>

                {manager && <span style={{ color: "#9ca3af", fontSize: "0.78rem" }}>Reports to {manager.name}</span>}

                <span style={{ color: "#6b7280", fontSize: "0.78rem", fontFamily: "monospace" }}>{agent.adapterType}</span>

                <span style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8rem", color: "#374151" }}>
                  <Circle size={8} fill={sc.dot} color={sc.dot} />
                  {sc.label}
                </span>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
