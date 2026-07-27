// Agent detail page.
import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Circle, Calendar, DollarSign } from "lucide-react";

import { prisma } from "@hr/db";

import { getAgent, listAgents } from "@/lib/axarium/agents";
import { listIssues } from "@/lib/axarium/issues";
import { listRuns } from "@/lib/axarium/runs";
import { TriggerRunButton } from "./TriggerRunButton";

export const dynamic = "force-dynamic";

const statusColor: Record<string, { dot: string; label: string; bg: string; text: string }> = {
  draft:      { dot: "#9ca3af", label: "Draft",      bg: "#f3f4f6", text: "#4b5563" },
  active:     { dot: "#16a34a", label: "Active",     bg: "#f0fdf4", text: "#15803d" },
  paused:     { dot: "#ca8a04", label: "Paused",     bg: "#fef9c3", text: "#92400e" },
  terminated: { dot: "#dc2626", label: "Terminated", bg: "#fef2f2", text: "#b91c1c" },
};

export default async function AgentDetailPage({
  params,
}: {
  params: Promise<{ companyId: string; agentId: string }>;
}) {
  const { companyId, agentId } = await params;

  const agent = await getAgent(prisma, companyId, agentId);
  if (!agent) redirect(`/axarium/${companyId}/agents`);

  const [allAgents, agentIssues, recentRuns] = await Promise.all([
    listAgents(prisma, companyId),
    listIssues(prisma, companyId, { assigneeAgentId: agentId }),
    listRuns(prisma, companyId, { agentId, limit: 5 }),
  ]);

  const agentMap = new Map(allAgents.map(a => [a.id, a]));
  const manager = agent.managerAgentId ? agentMap.get(agent.managerAgentId) : null;
  const reports = allAgents.filter(a => a.managerAgentId === agentId);
  const sc = statusColor[agent.status] ?? { dot: "#9ca3af", label: "Draft", bg: "#f3f4f6", text: "#4b5563" };
  const openIssues = agentIssues.filter(i => !["done", "cancelled"].includes(i.status));

  return (
    <div style={{ padding: "2rem", maxWidth: 800, margin: "0 auto" }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem", color: "#6b7280", fontSize: "0.85rem" }}>
        <Link href={`/axarium/${companyId}/agents`} style={{ color: "#6b7280", textDecoration: "none" }}>Agents</Link>
        <span>›</span>
        <span>{agent.name}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 240px", gap: "1.5rem" }}>
        {/* Main */}
        <div>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1.5rem" }}>
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "1.2rem", flexShrink: 0 }}>
              {agent.name[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <h1 style={{ fontSize: "1.375rem", fontWeight: 700, margin: 0, color: "#111827" }}>{agent.name}</h1>
                <span style={{ background: sc.bg, color: sc.text, padding: "0.2rem 0.625rem", borderRadius: 999, fontSize: "0.75rem", fontWeight: 500, display: "flex", alignItems: "center", gap: "0.375rem" }}>
                  <Circle size={7} fill={sc.dot} color={sc.dot} /> {sc.label}
                </span>
              </div>
              {agent.title && <p style={{ margin: "0.25rem 0 0", color: "#6b7280", fontSize: "0.9rem" }}>{agent.title}</p>}
            </div>
          </div>

          {agent.description && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem 1.25rem", marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.85rem", fontWeight: 600, color: "#374151" }}>Description</h3>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "#374151", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{agent.description}</p>
            </div>
          )}

          {agent.responsibilities && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem 1.25rem", marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.85rem", fontWeight: 600, color: "#374151" }}>Responsibilities</h3>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "#374151", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{agent.responsibilities}</p>
            </div>
          )}

          {/* Direct reports */}
          {reports.length > 0 && (
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden", marginBottom: "1.5rem" }}>
              <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid #e5e7eb", fontWeight: 600, fontSize: "0.85rem" }}>Direct reports ({reports.length})</div>
              {reports.map((r, i) => (
                <Link key={r.id} href={`/axarium/${companyId}/agents/${r.id}`} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.625rem 1rem", borderBottom: i < reports.length - 1 ? "1px solid #f3f4f6" : "none", textDecoration: "none", color: "#111827", fontSize: "0.875rem" }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.8rem" }}>{r.name[0]}</div>
                  <div>
                    <div style={{ fontWeight: 500 }}>{r.name}</div>
                    {r.title && <div style={{ color: "#6b7280", fontSize: "0.78rem" }}>{r.title}</div>}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Recent runs */}
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden", marginBottom: "1.5rem" }}>
            <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Recent runs</span>
              <Link href={`/axarium/${companyId}/runs?agentId=${agentId}`} style={{ fontSize: "0.75rem", color: "#2563eb", textDecoration: "none" }}>View all</Link>
            </div>
            {recentRuns.length === 0 ? (
              <div style={{ padding: "1.25rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ color: "#9ca3af", fontSize: "0.875rem" }}>No runs yet.</span>
                <TriggerRunButton companyId={companyId} agentId={agentId} />
              </div>
            ) : (
              <>
                {recentRuns.map((run, i) => {
                  const dot = run.status === "running" ? "#2563eb" : run.status === "succeeded" ? "#16a34a" : run.status === "failed" ? "#dc2626" : "#9ca3af";
                  return (
                    <Link key={run.id} href={`/axarium/${companyId}/runs/${run.id}`} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.625rem 1rem", borderBottom: i < recentRuns.length - 1 ? "1px solid #f3f4f6" : "none", textDecoration: "none", color: "#111827", fontSize: "0.875rem" }}>
                      <Circle size={8} fill={dot} color={dot} style={{ flexShrink: 0 }} />
                      <span style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#9ca3af" }}>{run.id.slice(0, 12)}</span>
                      {run.trigger && <span style={{ color: "#6b7280", fontSize: "0.78rem" }}>{run.trigger}</span>}
                      <span style={{ marginLeft: "auto", color: "#9ca3af", fontSize: "0.75rem" }}>{new Date(run.createdAt).toLocaleDateString()}</span>
                    </Link>
                  );
                })}
                <div style={{ padding: "0.75rem 1rem", borderTop: "1px solid #f3f4f6", display: "flex", justifyContent: "flex-end" }}>
                  <TriggerRunButton companyId={companyId} agentId={agentId} />
                </div>
              </>
            )}
          </div>

          {/* Open tasks */}
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
            <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid #e5e7eb", fontWeight: 600, fontSize: "0.85rem" }}>Open tasks ({openIssues.length})</div>
            {openIssues.length === 0 ? (
              <div style={{ padding: "1.5rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>No open tasks.</div>
            ) : (
              openIssues.map((issue, i) => (
                <Link key={issue.id} href={`/axarium/${companyId}/tasks/${issue.id}`} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.625rem 1rem", borderBottom: i < openIssues.length - 1 ? "1px solid #f3f4f6" : "none", textDecoration: "none", color: "#111827", fontSize: "0.875rem" }}>
                  <span style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#9ca3af" }}>{issue.identifier}</span>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{issue.title}</span>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <Field label="Adapter">{agent.adapterType}</Field>
            {manager && (
              <Field label="Manager">
                <Link href={`/axarium/${companyId}/agents/${manager.id}`} style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.85rem" }}>{manager.name}</Link>
              </Field>
            )}
            <Field label="Slug"><span style={{ fontFamily: "monospace", fontSize: "0.8rem" }}>{agent.slug}</span></Field>
            {agent.monthlyBudget !== null && (
              <Field label="Budget">
                <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.85rem" }}>
                  <DollarSign size={12} color="#6b7280" />
                  {Number(agent.monthlyBudget).toLocaleString()} / mo
                </span>
              </Field>
            )}
            {agent.heartbeatEnabled && (
              <Field label="Heartbeat">
                <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8rem", color: "#15803d" }}>
                  <Calendar size={12} />
                  {agent.heartbeatSchedule ?? "enabled"}
                </span>
              </Field>
            )}
            <Field label="Created">
              <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>{new Date(agent.createdAt).toLocaleDateString()}</span>
            </Field>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.375rem 0", borderBottom: "1px solid #f3f4f6" }}>
      <span style={{ fontSize: "0.78rem", color: "#9ca3af", fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: "0.85rem", color: "#374151", textAlign: "right", maxWidth: "60%" }}>{children}</span>
    </div>
  );
}
