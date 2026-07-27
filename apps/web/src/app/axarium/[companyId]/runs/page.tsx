// Runs — list of agent execution sessions for this company.
import React from "react";
import Link from "next/link";
import { Circle, Clock } from "lucide-react";

import { prisma } from "@hr/db";

import { listRuns } from "@/lib/axarium/runs";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

const DEFAULT_RUN_SC = { label: "Unknown", bg: "#f3f4f6", text: "#4b5563", dot: "#9ca3af" };
const runStatusConfig: Partial<Record<string, { label: string; bg: string; text: string; dot: string }>> = {
  queued:    { label: "Queued",    bg: "#f3f4f6", text: "#4b5563", dot: "#9ca3af" },
  running:   { label: "Running",   bg: "#eff6ff", text: "#1d4ed8", dot: "#2563eb" },
  succeeded: { label: "Succeeded", bg: "#f0fdf4", text: "#15803d", dot: "#16a34a" },
  failed:    { label: "Failed",    bg: "#fef2f2", text: "#b91c1c", dot: "#dc2626" },
  cancelled: { label: "Cancelled", bg: "#f9fafb", text: "#6b7280", dot: "#9ca3af" },
};

function elapsed(start: Date | null, end: Date | null) {
  if (!start) return null;
  const ms = (end ?? new Date()).getTime() - start.getTime();
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

export default async function RunsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const [runs, agents] = await Promise.all([
    listRuns(prisma, companyId, { limit: 50 }),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Runs</h1>
        <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
          Agent execution sessions
        </p>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {runs.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>
            No runs yet. Trigger an agent from its detail page to create a run.
          </div>
        ) : (
          runs.map((run, i) => {
            const agent = run.agentId ? agentMap.get(run.agentId) : null;
            const sc = runStatusConfig[run.status] ?? DEFAULT_RUN_SC;
            const dur = elapsed(run.startedAt, run.finishedAt);

            return (
              <Link
                key={run.id}
                href={`/axarium/${companyId}/runs/${run.id}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "0.875rem 1.25rem",
                  borderBottom: i < runs.length - 1 ? "1px solid #f3f4f6" : "none",
                  textDecoration: "none",
                  color: "#111827",
                }}
              >
                {/* Status dot */}
                <Circle size={9} fill={sc.dot} color={sc.dot} style={{ flexShrink: 0 }} />

                {/* Agent */}
                <div style={{ width: 180, minWidth: 0 }}>
                  {agent ? (
                    <>
                      <div style={{ fontWeight: 500, fontSize: "0.875rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {agent.name}
                      </div>
                      {agent.title && (
                        <div style={{ color: "#6b7280", fontSize: "0.75rem" }}>{agent.title}</div>
                      )}
                    </>
                  ) : (
                    <span style={{ color: "#9ca3af", fontSize: "0.875rem" }}>—</span>
                  )}
                </div>

                {/* Run ID */}
                <div style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#9ca3af", width: 100, flexShrink: 0 }}>
                  {run.id.slice(0, 12)}
                </div>

                {/* Trigger */}
                {run.trigger && (
                  <div style={{ fontSize: "0.78rem", color: "#6b7280", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {run.trigger}
                  </div>
                )}

                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "1rem", flexShrink: 0 }}>
                  {dur && (
                    <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#6b7280", fontSize: "0.75rem" }}>
                      <Clock size={11} /> {dur}
                    </span>
                  )}
                  <span
                    style={{
                      background: sc.bg,
                      color: sc.text,
                      padding: "0.2rem 0.625rem",
                      borderRadius: 999,
                      fontSize: "0.72rem",
                      fontWeight: 500,
                    }}
                  >
                    {sc.label}
                  </span>
                  <span style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                    {new Date(run.createdAt).toLocaleString()}
                  </span>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
