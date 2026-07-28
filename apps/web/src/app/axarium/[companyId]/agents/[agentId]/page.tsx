// Agent detail page — tabbed (Overview / Tasks / Runs / Activity / Costs /
// Skills / Configuration) via ?tab=. Server-rendered; the active tab decides
// which section renders. Header actions (Pause/Resume/Terminate) and the run
// trigger are client islands.
import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Circle, Calendar, DollarSign } from "lucide-react";

import { prisma } from "@hr/db";

import { getAgentDetail, listAgents } from "@/lib/axarium/agents";
import { listActivity } from "@/lib/axarium/activity";
import { listCostEvents } from "@/lib/axarium/costs";
import { listIssues } from "@/lib/axarium/issues";
import { currentPeriodStart } from "@/lib/axarium/period";
import { listRuns } from "@/lib/axarium/runs";
import { AgentStatusActions } from "./AgentStatusActions";
import { TriggerRunButton } from "./TriggerRunButton";

export const dynamic = "force-dynamic";

const TABS = ["overview", "tasks", "runs", "activity", "costs", "skills", "configuration"] as const;
type Tab = (typeof TABS)[number];

const statusColor: Record<string, { dot: string; label: string; bg: string; text: string }> = {
  draft:         { dot: "#9ca3af", label: "Draft",         bg: "#f3f4f6", text: "#4b5563" },
  active:        { dot: "#16a34a", label: "Active",        bg: "#f0fdf4", text: "#15803d" },
  idle:          { dot: "#9ca3af", label: "Idle",          bg: "#f3f4f6", text: "#4b5563" },
  paused:        { dot: "#ca8a04", label: "Paused",        bg: "#fef9c3", text: "#92400e" },
  budget_paused: { dot: "#ea580c", label: "Budget paused", bg: "#fff7ed", text: "#c2410c" },
  error:         { dot: "#dc2626", label: "Error",         bg: "#fef2f2", text: "#b91c1c" },
  terminated:    { dot: "#3f3f46", label: "Terminated",    bg: "#f4f4f5", text: "#3f3f46" },
};

const runDot: Record<string, string> = {
  running: "#2563eb", succeeded: "#16a34a", failed: "#dc2626", cancelled: "#9ca3af", queued: "#9ca3af",
};

export default async function AgentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ companyId: string; agentId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { companyId, agentId } = await params;
  const { tab: tabParam } = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(tabParam ?? "")
    ? (tabParam as Tab)
    : "overview";

  const agent = await getAgentDetail(prisma, companyId, agentId).catch(() => null);
  if (!agent) redirect(`/axarium/${companyId}/agents`);

  const [allAgents, agentIssues, runs, activity, costEvents] = await Promise.all([
    listAgents(prisma, companyId),
    listIssues(prisma, companyId, { assigneeAgentId: agentId }),
    listRuns(prisma, companyId, { agentId, limit: 25 }),
    listActivity(prisma, companyId, { objectId: agentId }),
    listCostEvents(prisma, companyId, { agentId, since: currentPeriodStart() }),
  ]);

  const agentMap = new Map(allAgents.map((a) => [a.id, a]));
  const manager = agent.managerAgentId ? agentMap.get(agent.managerAgentId) : null;
  const reports = allAgents.filter((a) => a.managerAgentId === agentId);
  const openIssues = agentIssues.filter((i) => !["done", "cancelled"].includes(i.status));
  const sc = statusColor[agent.status] ?? statusColor.draft!;

  const spend = Number(agent.currentPeriodCost);
  const budget = agent.budgetAmount != null ? Number(agent.budgetAmount) : null;
  const pct = budget && budget > 0 ? Math.min(100, (spend / budget) * 100) : null;

  const tabHref = (t: Tab) => `/axarium/${companyId}/agents/${agentId}?tab=${t}`;

  return (
    <div style={{ padding: "2rem", maxWidth: 900, margin: "0 auto" }}>
      <div style={{ marginBottom: "1rem", fontSize: "0.85rem", color: "#6b7280" }}>
        <Link href={`/axarium/${companyId}/agents`} style={{ color: "#6b7280", textDecoration: "none" }}>Agents</Link>
        <span> › </span>
        <span>{agent.name}</span>
      </div>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1.25rem" }}>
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
          <p style={{ margin: "0.25rem 0 0", color: "#6b7280", fontSize: "0.9rem" }}>
            {agent.title ?? "—"}
            {manager && (
              <> · reports to <Link href={`/axarium/${companyId}/agents/${manager.id}`} style={{ color: "#2563eb", textDecoration: "none" }}>{manager.name}</Link></>
            )}
          </p>
        </div>
        <AgentStatusActions companyId={companyId} agentId={agentId} status={agent.status} />
      </div>

      {/* Tab nav */}
      <div style={{ display: "flex", gap: "0.25rem", borderBottom: "1px solid #e5e7eb", marginBottom: "1.25rem", flexWrap: "wrap" }}>
        {TABS.map((t) => {
          const active = t === tab;
          return (
            <Link key={t} href={tabHref(t)} style={{ padding: "0.5rem 0.875rem", fontSize: "0.85rem", fontWeight: 500, textDecoration: "none", textTransform: "capitalize", color: active ? "#111827" : "#6b7280", borderBottom: active ? "2px solid #111827" : "2px solid transparent", marginBottom: -1 }}>
              {t}
            </Link>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "0.875rem" }}>
            <Stat label="Budget this period">
              {budget != null ? (
                <>
                  <div style={{ fontSize: "0.95rem", fontWeight: 600 }}>${spend.toFixed(2)} / ${budget.toFixed(2)}</div>
                  <div style={{ height: 5, background: "#f3f4f6", borderRadius: 3, marginTop: 4, overflow: "hidden" }}>
                    <div style={{ width: `${pct ?? 0}%`, height: "100%", background: (pct ?? 0) >= 100 ? "#dc2626" : (pct ?? 0) >= 80 ? "#ea580c" : "#16a34a" }} />
                  </div>
                </>
              ) : <span style={{ color: "#9ca3af" }}>No budget set</span>}
            </Stat>
            <Stat label="Direct reports"><span style={{ fontSize: "1.1rem", fontWeight: 600 }}>{agent.directReports}</span></Stat>
            <Stat label="Last activity">{agent.lastActiveAt ? new Date(agent.lastActiveAt).toLocaleString() : "—"}</Stat>
            <Stat label="Heartbeat">{agent.heartbeatEnabled ? (agent.heartbeatSchedule ?? "enabled") : "off"}</Stat>
          </div>

          {agent.description && <Card title="Description"><p style={{ margin: 0, fontSize: "0.875rem", color: "#374151", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{agent.description}</p></Card>}

          {reports.length > 0 && (
            <Card title={`Direct reports (${reports.length})`} pad={false}>
              {reports.map((r, i) => (
                <Link key={r.id} href={`/axarium/${companyId}/agents/${r.id}`} style={rowLink(i < reports.length - 1)}>
                  <div style={{ width: 26, height: 26, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.75rem" }}>{r.name[0]}</div>
                  <span style={{ fontWeight: 500, fontSize: "0.85rem" }}>{r.name}</span>
                  {r.title && <span style={{ color: "#6b7280", fontSize: "0.78rem" }}>{r.title}</span>}
                </Link>
              ))}
            </Card>
          )}

          <Card title="Recent runs" pad={false}>
            {runs.length === 0 ? (
              <div style={{ padding: "1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#9ca3af", fontSize: "0.875rem" }}>No runs yet.</span>
                <TriggerRunButton companyId={companyId} agentId={agentId} />
              </div>
            ) : runs.slice(0, 5).map((run, i) => (
              <Link key={run.id} href={`/axarium/${companyId}/runs/${run.id}`} style={rowLink(i < Math.min(runs.length, 5) - 1)}>
                <Circle size={8} fill={runDot[run.status] ?? "#9ca3af"} color={runDot[run.status] ?? "#9ca3af"} />
                <span style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#9ca3af" }}>{run.id.slice(0, 12)}</span>
                {run.trigger && <span style={{ color: "#6b7280", fontSize: "0.78rem" }}>{run.trigger}</span>}
                <span style={{ marginLeft: "auto", color: "#9ca3af", fontSize: "0.75rem" }}>{new Date(run.createdAt).toLocaleDateString()}</span>
              </Link>
            ))}
          </Card>
        </div>
      )}

      {tab === "tasks" && (
        <Card title={`Assigned tasks (${agentIssues.length})`} pad={false}>
          {agentIssues.length === 0 ? <Empty>No tasks assigned.</Empty> : agentIssues.map((issue, i) => (
            <Link key={issue.id} href={`/axarium/${companyId}/tasks/${issue.id}`} style={rowLink(i < agentIssues.length - 1)}>
              <span style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#9ca3af" }}>{issue.identifier}</span>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.85rem" }}>{issue.title}</span>
              <span style={{ fontSize: "0.72rem", color: "#6b7280" }}>{issue.status}</span>
            </Link>
          ))}
          <div style={{ padding: "0.5rem 1rem", fontSize: "0.75rem", color: "#9ca3af" }}>{openIssues.length} open</div>
        </Card>
      )}

      {tab === "runs" && (
        <Card title={`Run history (${runs.length})`} pad={false}>
          {runs.length === 0 ? <Empty>No runs yet.</Empty> : runs.map((run, i) => (
            <Link key={run.id} href={`/axarium/${companyId}/runs/${run.id}`} style={rowLink(i < runs.length - 1)}>
              <Circle size={8} fill={runDot[run.status] ?? "#9ca3af"} color={runDot[run.status] ?? "#9ca3af"} />
              <span style={{ fontFamily: "monospace", fontSize: "0.72rem", color: "#9ca3af" }}>{run.id.slice(0, 12)}</span>
              <span style={{ fontSize: "0.78rem", color: "#6b7280" }}>{run.trigger ?? run.triggerType ?? "—"}</span>
              <span style={{ fontSize: "0.78rem", color: "#374151" }}>{run.status}</span>
              {run.cost != null && <span style={{ fontSize: "0.75rem", color: "#6b7280" }}>${Number(run.cost).toFixed(2)}</span>}
              <span style={{ marginLeft: "auto", color: "#9ca3af", fontSize: "0.72rem" }}>{new Date(run.createdAt).toLocaleString()}</span>
            </Link>
          ))}
        </Card>
      )}

      {tab === "activity" && (
        <Card title="Activity" pad={false}>
          {activity.length === 0 ? <Empty>No activity recorded.</Empty> : activity.map((ev, i) => (
            <div key={ev.id} style={{ ...rowLink(i < activity.length - 1), cursor: "default" }}>
              <span style={{ fontSize: "0.8rem", color: "#374151" }}>{ev.verb}</span>
              <span style={{ fontSize: "0.72rem", color: "#9ca3af" }}>{ev.actorType}</span>
              <span style={{ marginLeft: "auto", color: "#9ca3af", fontSize: "0.72rem" }}>{new Date(ev.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </Card>
      )}

      {tab === "costs" && <CostsTab spend={spend} budget={budget} events={costEvents} />}

      {tab === "skills" && (
        <Card title="Skills"><Empty>No skills assigned yet.</Empty></Card>
      )}

      {tab === "configuration" && (
        <Card title="Configuration">
          <Field label="Adapter type">{agent.adapterType}</Field>
          <Field label="Adapter config"><pre style={{ margin: 0, fontSize: "0.75rem", color: "#374151", whiteSpace: "pre-wrap", fontFamily: "monospace" }}>{agent.adapterConfig ? JSON.stringify(agent.adapterConfig, null, 2) : "—"}</pre></Field>
          <Field label="Concurrency limit">{agent.concurrencyLimit}</Field>
          <Field label="Heartbeat schedule">{agent.heartbeatSchedule ?? (agent.heartbeatEnabled ? "enabled" : "off")}</Field>
          <Field label="Monthly budget">{budget != null ? `$${budget.toFixed(2)} ${agent.currency}` : "—"}</Field>
          <Field label="Slug"><span style={{ fontFamily: "monospace" }}>{agent.slug}</span></Field>
          <div style={{ marginTop: "0.75rem" }}>
            <Link href={`/axarium/${companyId}/agents/${agentId}/edit`} style={{ fontSize: "0.8rem", color: "#2563eb", textDecoration: "none" }}>Edit configuration →</Link>
          </div>
        </Card>
      )}
    </div>
  );
}

function CostsTab({ spend, budget, events }: { spend: number; budget: number | null; events: { amount: unknown; createdAt: Date }[] }) {
  // Bucket spend by day for the current period.
  const byDay = new Map<string, number>();
  for (const e of events) {
    const day = new Date(e.createdAt).toISOString().slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + Number(e.amount));
  }
  const days = Array.from(byDay.entries()).sort(([a], [b]) => a.localeCompare(b));
  const max = Math.max(1, ...days.map(([, v]) => v));
  const pct = budget && budget > 0 ? Math.min(100, (spend / budget) * 100) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <Card title="Spend vs budget (this period)">
        <div style={{ fontSize: "1.1rem", fontWeight: 700 }}>
          ${spend.toFixed(2)}{budget != null && <span style={{ color: "#9ca3af", fontWeight: 400 }}> / ${budget.toFixed(2)}</span>}
        </div>
        {budget != null && (
          <div style={{ height: 8, background: "#f3f4f6", borderRadius: 4, marginTop: 6, overflow: "hidden" }}>
            <div style={{ width: `${pct ?? 0}%`, height: "100%", background: (pct ?? 0) >= 100 ? "#dc2626" : (pct ?? 0) >= 80 ? "#ea580c" : "#16a34a" }} />
          </div>
        )}
      </Card>
      <Card title="Spend by day">
        {days.length === 0 ? <Empty>No spend recorded this period.</Empty> : (
          <div style={{ display: "flex", alignItems: "flex-end", gap: "0.4rem", height: 140, padding: "0.5rem 0" }}>
            {days.map(([day, val]) => (
              <div key={day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div title={`$${val.toFixed(2)}`} style={{ width: "100%", maxWidth: 28, height: `${(val / max) * 100}%`, minHeight: 2, background: "#2563eb", borderRadius: "3px 3px 0 0" }} />
                <span style={{ fontSize: "0.6rem", color: "#9ca3af" }}>{day.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "0.75rem 0.875rem" }}>
      <div style={{ fontSize: "0.72rem", color: "#9ca3af", fontWeight: 500, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: "0.85rem", color: "#374151" }}>{children}</div>
    </div>
  );
}

function Card({ title, children, pad = true }: { title: string; children: React.ReactNode; pad?: boolean }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
      <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid #e5e7eb", fontWeight: 600, fontSize: "0.85rem" }}>{title}</div>
      <div style={pad ? { padding: "1rem" } : undefined}>{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", padding: "0.4rem 0", borderBottom: "1px solid #f3f4f6", fontSize: "0.85rem" }}>
      <span style={{ color: "#9ca3af", fontWeight: 500 }}>{label}</span>
      <span style={{ color: "#374151", textAlign: "right", maxWidth: "65%" }}>{children}</span>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: "1.5rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>{children}</div>;
}

function rowLink(border: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
    padding: "0.625rem 1rem",
    borderBottom: border ? "1px solid #f3f4f6" : "none",
    textDecoration: "none",
    color: "#111827",
  };
}
