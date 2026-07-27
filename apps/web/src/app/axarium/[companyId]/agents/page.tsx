// Axarium agents list page. Tabs filter by status (?status=), a debounced
// search box filters by name/title, and each row surfaces manager, adapter,
// status, current task, last activity, spend/budget and heartbeat.
import Link from "next/link";
import { Plus, Circle, Calendar } from "lucide-react";

import { prisma } from "@hr/db";

import { listAgents } from "@/lib/axarium/agents";
import { listIssues } from "@/lib/axarium/issues";
import { currentPeriodStart } from "@/lib/axarium/period";
import { AgentsSearch } from "./AgentsSearch";

export const dynamic = "force-dynamic";

const statusColor: Record<string, { dot: string; label: string }> = {
  draft: { dot: "#9ca3af", label: "Draft" },
  active: { dot: "#16a34a", label: "Active" },
  running: { dot: "#2563eb", label: "Running" },
  idle: { dot: "#9ca3af", label: "Idle" },
  paused: { dot: "#ca8a04", label: "Paused" },
  budget_paused: { dot: "#ea580c", label: "Budget paused" },
  error: { dot: "#dc2626", label: "Error" },
  terminated: { dot: "#3f3f46", label: "Terminated" },
};

const TABS = [
  { key: "", label: "All" },
  { key: "active", label: "Active" },
  { key: "running", label: "Running" },
  { key: "paused", label: "Paused" },
  { key: "terminated", label: "Terminated" },
];

export default async function AgentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ companyId: string }>;
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const { companyId } = await params;
  const { status: statusParam, search } = await searchParams;

  const [all, runningRuns, costs, issues] = await Promise.all([
    listAgents(prisma, companyId),
    prisma.axRun.findMany({
      where: { companyId, status: "running" },
      select: { agentId: true },
    }),
    prisma.axCostEvent.groupBy({
      by: ["agentId"],
      where: { companyId, createdAt: { gte: currentPeriodStart() } },
      _sum: { amount: true },
    }),
    listIssues(prisma, companyId, {}),
  ]);

  const agentMap = new Map(all.map((a) => [a.id, a]));
  const runningSet = new Set(
    runningRuns.map((r) => r.agentId).filter((x): x is string => !!x),
  );
  const spendMap = new Map(
    costs.map((c) => [c.agentId, Number(c._sum.amount ?? 0)]),
  );
  // Latest open task per agent (issues come newest-first from listIssues).
  const taskMap = new Map<string, { identifier: string; title: string }>();
  for (const issue of issues) {
    if (
      issue.assigneeAgentId &&
      !["done", "cancelled"].includes(issue.status) &&
      !taskMap.has(issue.assigneeAgentId)
    ) {
      taskMap.set(issue.assigneeAgentId, {
        identifier: issue.identifier,
        title: issue.title,
      });
    }
  }

  // Search first so tab counts reflect the query.
  const q = search?.trim().toLowerCase();
  const searched = q
    ? all.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.title ?? "").toLowerCase().includes(q),
      )
    : all;

  const counts: Record<string, number> = {
    "": searched.length,
    active: searched.filter((a) => a.status === "active").length,
    running: searched.filter((a) => runningSet.has(a.id)).length,
    paused: searched.filter((a) => a.status === "paused").length,
    terminated: searched.filter((a) => a.status === "terminated").length,
  };

  const agents = searched.filter((a) => {
    if (!statusParam) return true;
    if (statusParam === "running") return runningSet.has(a.id);
    return a.status === statusParam;
  });

  const tabHref = (key: string) => {
    const p = new URLSearchParams();
    if (key) p.set("status", key);
    if (search) p.set("search", search);
    const qs = p.toString();
    return `/axarium/${companyId}/agents${qs ? `?${qs}` : ""}`;
  };

  return (
    <div style={{ padding: "2rem", maxWidth: 1080, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Agents</h1>
        <Link href={`/axarium/${companyId}/agents/new`} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#111827", color: "#fff", padding: "0.5rem 1rem", borderRadius: 6, textDecoration: "none", fontWeight: 500, fontSize: "0.875rem" }}>
          <Plus size={16} /> New agent
        </Link>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0.25rem", borderBottom: "1px solid #e5e7eb", marginBottom: "1rem" }}>
        {TABS.map((t) => {
          const active = (statusParam ?? "") === t.key;
          return (
            <Link
              key={t.key || "all"}
              href={tabHref(t.key)}
              style={{
                padding: "0.5rem 0.875rem",
                fontSize: "0.85rem",
                fontWeight: 500,
                textDecoration: "none",
                color: active ? "#111827" : "#6b7280",
                borderBottom: active ? "2px solid #111827" : "2px solid transparent",
                marginBottom: -1,
              }}
            >
              {t.label}{" "}
              <span style={{ color: "#9ca3af", fontSize: "0.78rem" }}>{counts[t.key] ?? 0}</span>
            </Link>
          );
        })}
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <AgentsSearch companyId={companyId} status={statusParam} initial={search} />
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {agents.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}>
            {all.length === 0 ? (
              <>No agents yet. <Link href={`/axarium/${companyId}/agents/new`} style={{ color: "#2563eb" }}>Add one</Link>.</>
            ) : (
              "No agents match this filter."
            )}
          </div>
        ) : (
          agents.map((agent, i) => {
            const isRunning = runningSet.has(agent.id);
            const sc = statusColor[isRunning ? "running" : agent.status] ?? { dot: "#9ca3af", label: "Draft" };
            const manager = agent.managerAgentId ? agentMap.get(agent.managerAgentId) : null;
            const task = taskMap.get(agent.id);
            const spend = spendMap.get(agent.id) ?? 0;
            const budget = agent.monthlyBudget != null ? Number(agent.monthlyBudget) : null;
            const pct = budget && budget > 0 ? Math.min(100, (spend / budget) * 100) : null;
            const lastActivity = agent.lastActiveAt ?? agent.lastHeartbeatAt;
            return (
              <Link
                key={agent.id}
                href={`/axarium/${companyId}/agents/${agent.id}`}
                style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.875rem 1.25rem", borderBottom: i < agents.length - 1 ? "1px solid #f3f4f6" : "none", textDecoration: "none", color: "#111827" }}
              >
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.9rem", flexShrink: 0, color: "#374151" }}>
                  {agent.name[0]?.toUpperCase()}
                </div>

                <div style={{ width: 180, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{agent.name}</div>
                  {agent.title && <div style={{ color: "#6b7280", fontSize: "0.78rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{agent.title}</div>}
                </div>

                <span style={{ width: 120, color: "#9ca3af", fontSize: "0.75rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {manager ? `↑ ${manager.name}` : "—"}
                </span>

                <span style={{ width: 90, color: "#6b7280", fontSize: "0.75rem", fontFamily: "monospace" }}>{agent.adapterType}</span>

                <span style={{ width: 118, display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.78rem", color: "#374151" }}>
                  <Circle size={8} fill={sc.dot} color={sc.dot} /> {sc.label}
                </span>

                <span style={{ flex: 1, minWidth: 0, fontSize: "0.75rem", color: task ? "#2563eb" : "#d1d5db", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {task ? `${task.identifier} ${task.title}` : "—"}
                </span>

                <span style={{ width: 80, fontSize: "0.72rem", color: "#9ca3af" }}>
                  {lastActivity ? new Date(lastActivity).toLocaleDateString() : "—"}
                </span>

                {/* Spend / budget utilization */}
                <span style={{ width: 96 }}>
                  {budget != null ? (
                    <>
                      <div style={{ fontSize: "0.7rem", color: "#6b7280", marginBottom: 2 }}>
                        ${spend.toFixed(0)} / ${budget.toFixed(0)}
                      </div>
                      <div style={{ height: 4, background: "#f3f4f6", borderRadius: 2, overflow: "hidden" }}>
                        <div style={{ width: `${pct ?? 0}%`, height: "100%", background: (pct ?? 0) >= 100 ? "#dc2626" : (pct ?? 0) >= 80 ? "#ea580c" : "#16a34a" }} />
                      </div>
                    </>
                  ) : (
                    <span style={{ fontSize: "0.72rem", color: "#d1d5db" }}>no budget</span>
                  )}
                </span>

                <span style={{ width: 84, display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.72rem", color: agent.heartbeatEnabled ? "#15803d" : "#d1d5db" }}>
                  {agent.heartbeatEnabled ? (<><Calendar size={11} /> {agent.heartbeatSchedule ?? "on"}</>) : "—"}
                </span>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
