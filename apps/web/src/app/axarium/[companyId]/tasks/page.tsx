// Axarium tasks list — List (table) and Board (Kanban) views with URL-driven
// status/priority/assignee/search filters and sort.
import Link from "next/link";

import { prisma } from "@hr/db";
import type { AxIssuePriority, AxIssueStatus } from "@hr/db";

import { listIssues } from "@/lib/axarium/issues";
import { listAgents } from "@/lib/axarium/agents";
import { TaskFilters } from "./TaskFilters";

export const dynamic = "force-dynamic";

const STATUS_ORDER: AxIssueStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "blocked",
  "in_review",
  "done",
  "cancelled",
];

const STATUS_LABEL: Record<string, string> = {
  backlog: "Backlog",
  todo: "Todo",
  in_progress: "In Progress",
  in_review: "In Review",
  blocked: "Blocked",
  done: "Done",
  cancelled: "Cancelled",
};

const priorityColor: Record<string, string> = {
  critical: "#dc2626",
  high: "#ea580c",
  medium: "#ca8a04",
  low: "#6b7280",
};

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    backlog: { bg: "#f3f4f6", text: "#4b5563" },
    todo: { bg: "#eff6ff", text: "#1d4ed8" },
    in_progress: { bg: "#f0fdf4", text: "#15803d" },
    in_review: { bg: "#fef9c3", text: "#92400e" },
    done: { bg: "#f0fdf4", text: "#166534" },
    blocked: { bg: "#fef2f2", text: "#b91c1c" },
    cancelled: { bg: "#f9fafb", text: "#6b7280" },
  };
  const c = colors[status] ?? { bg: "#f3f4f6", text: "#4b5563" };
  return (
    <span style={{ background: c.bg, color: c.text, padding: "0.2rem 0.6rem", borderRadius: 999, fontSize: "0.72rem", fontWeight: 500 }}>
      {status.replace("_", " ")}
    </span>
  );
}

function PriorityDot({ priority }: { priority: string }) {
  return (
    <span
      title={priority}
      style={{ color: priorityColor[priority] ?? "#6b7280", fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}
    >
      {priority === "critical" ? "URG" : priority.slice(0, 3).toUpperCase()}
    </span>
  );
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
function csv(v: string | string[] | undefined): string[] {
  const s = first(v);
  return s ? s.split(",").map((x) => x.trim()).filter(Boolean) : [];
}

export default async function TasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ companyId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { companyId } = await params;
  const sp = await searchParams;

  const view = first(sp.view) === "board" ? "board" : "list";
  const statuses = csv(sp.status) as AxIssueStatus[];
  const priorities = csv(sp.priority) as AxIssuePriority[];
  const assignee = first(sp.assignee);
  const search = first(sp.q);

  const [issues, agents] = await Promise.all([
    listIssues(prisma, companyId, {
      ...(statuses.length ? { status: statuses } : {}),
      ...(priorities.length ? { priority: priorities } : {}),
      ...(assignee ? { assigneeAgentId: assignee } : {}),
      ...(search ? { search } : {}),
    }),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, { id: a.id, name: a.name }]));

  // Client-side sort (dataset is small; keeps the RSC query simple).
  const sort = first(sp.sort) ?? "updatedAt";
  const priRank: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  const sorted = [...issues].sort((a, b) => {
    if (sort === "priority") return (priRank[a.priority] ?? 9) - (priRank[b.priority] ?? 9);
    if (sort === "createdAt") return +new Date(b.createdAt) - +new Date(a.createdAt);
    return +new Date(b.updatedAt) - +new Date(a.updatedAt);
  });

  return (
    <div style={{ padding: "2rem", maxWidth: view === "board" ? 1200 : 960, margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0 0 1.25rem", color: "#111827" }}>Tasks</h1>

      <TaskFilters companyId={companyId} agents={agents.map((a) => ({ id: a.id, name: a.name, title: a.title }))} />

      {sorted.length === 0 ? (
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "3rem", textAlign: "center", color: "#6b7280" }}>
          No tasks match these filters.{" "}
          <Link href={`/axarium/${companyId}/tasks/new`} style={{ color: "#2563eb" }}>Create one</Link>.
        </div>
      ) : view === "board" ? (
        <BoardView companyId={companyId} issues={sorted} agentMap={agentMap} />
      ) : (
        <ListView companyId={companyId} issues={sorted} agentMap={agentMap} />
      )}
    </div>
  );
}

type IssueRow = Awaited<ReturnType<typeof listIssues>>[number];
type AgentRow = { id: string; name: string };

function ListView({
  companyId,
  issues,
  agentMap,
}: {
  companyId: string;
  issues: IssueRow[];
  agentMap: Map<string, AgentRow>;
}) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
      {issues.map((issue, i) => {
        const a = issue.assigneeAgentId ? agentMap.get(issue.assigneeAgentId) : null;
        return (
          <Link
            key={issue.id}
            href={`/axarium/${companyId}/tasks/${issue.id}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "1rem",
              padding: "0.75rem 1.25rem",
              borderBottom: i < issues.length - 1 ? "1px solid #f3f4f6" : "none",
              textDecoration: "none",
              color: "#111827",
            }}
          >
            <span style={{ width: 44, flexShrink: 0 }}>
              <PriorityDot priority={issue.priority} />
            </span>
            <span style={{ fontFamily: "monospace", fontSize: "0.76rem", color: "#9ca3af", flexShrink: 0, width: 64 }}>
              {issue.identifier}
            </span>
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.875rem" }}>
              {issue.title}
            </span>
            {a && <span style={{ color: "#6b7280", fontSize: "0.76rem", flexShrink: 0 }}>{a.name}</span>}
            {issue.dueAt && (
              <span style={{ color: "#9ca3af", fontSize: "0.72rem", flexShrink: 0 }}>
                {new Date(issue.dueAt).toLocaleDateString()}
              </span>
            )}
            <span style={{ color: "#9ca3af", fontSize: "0.72rem", flexShrink: 0, width: 90, textAlign: "right" }}>
              {new Date(issue.updatedAt).toLocaleDateString()}
            </span>
            <StatusBadge status={issue.status} />
          </Link>
        );
      })}
    </div>
  );
}

function BoardView({
  companyId,
  issues,
  agentMap,
}: {
  companyId: string;
  issues: IssueRow[];
  agentMap: Map<string, AgentRow>;
}) {
  const byStatus = new Map<string, IssueRow[]>();
  for (const s of STATUS_ORDER) byStatus.set(s, []);
  for (const issue of issues) {
    const bucket = byStatus.get(issue.status);
    if (bucket) bucket.push(issue);
    else byStatus.set(issue.status, [issue]);
  }

  return (
    <div style={{ display: "flex", gap: "0.75rem", overflowX: "auto", paddingBottom: "0.5rem" }}>
      {STATUS_ORDER.map((s) => {
        const col = byStatus.get(s) ?? [];
        return (
          <div key={s} style={{ minWidth: 240, width: 240, flexShrink: 0, background: "#f9fafb", borderRadius: 8, padding: "0.6rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem", padding: "0 0.25rem" }}>
              <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "#374151" }}>{STATUS_LABEL[s] ?? s}</span>
              <span style={{ fontSize: "0.72rem", color: "#9ca3af" }}>{col.length}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {col.map((issue) => {
                const a = issue.assigneeAgentId ? agentMap.get(issue.assigneeAgentId) : null;
                return (
                  <Link
                    key={issue.id}
                    href={`/axarium/${companyId}/tasks/${issue.id}`}
                    style={{
                      display: "block",
                      background: "#fff",
                      border: "1px solid #e5e7eb",
                      borderRadius: 6,
                      padding: "0.6rem 0.7rem",
                      textDecoration: "none",
                      color: "#111827",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                      <span style={{ fontFamily: "monospace", fontSize: "0.7rem", color: "#9ca3af" }}>{issue.identifier}</span>
                      <PriorityDot priority={issue.priority} />
                    </div>
                    <div style={{ fontSize: "0.82rem", lineHeight: 1.35, marginBottom: a ? "0.4rem" : 0 }}>{issue.title}</div>
                    {a && <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>{a.name}</div>}
                  </Link>
                );
              })}
              {col.length === 0 && (
                <div style={{ fontSize: "0.72rem", color: "#c4c7cc", textAlign: "center", padding: "0.75rem 0" }}>—</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
