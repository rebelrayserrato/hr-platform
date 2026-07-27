// Axarium tasks list page.
import Link from "next/link";
import { Plus } from "lucide-react";

import { prisma } from "@hr/db";

import { listIssues } from "@/lib/axarium/issues";
import { listAgents } from "@/lib/axarium/agents";
import type { AxIssueStatus } from "@hr/db";

export const dynamic = "force-dynamic";

const STATUSES: { value: AxIssueStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "backlog", label: "Backlog" },
  { value: "todo", label: "Todo" },
  { value: "in_progress", label: "In progress" },
  { value: "in_review", label: "In review" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
];

const PRIORITIES = ["critical", "high", "medium", "low"] as const;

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
    <span style={{ background: c.bg, color: c.text, padding: "0.2rem 0.625rem", borderRadius: 999, fontSize: "0.72rem", fontWeight: 500 }}>
      {status.replace("_", " ")}
    </span>
  );
}

export default async function TasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ companyId: string }>;
  searchParams: Promise<{ status?: string; assignee?: string }>;
}) {
  const { companyId } = await params;
  const { status, assignee } = await searchParams;

  const statusFilter = (status && status !== "all" ? status : undefined) as AxIssueStatus | undefined;

  const [issues, agents] = await Promise.all([
    listIssues(prisma, companyId, {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(assignee ? { assigneeAgentId: assignee } : {}),
    }),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map(a => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Tasks</h1>
        <Link href={`/axarium/${companyId}/tasks/new`} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#111827", color: "#fff", padding: "0.5rem 1rem", borderRadius: 6, textDecoration: "none", fontWeight: 500, fontSize: "0.875rem" }}>
          <Plus size={16} /> New task
        </Link>
      </div>

      {/* Status filter tabs */}
      <div style={{ display: "flex", gap: "0.25rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
        {STATUSES.map(s => {
          const isActive = (status ?? "all") === s.value;
          const href = s.value === "all"
            ? `/axarium/${companyId}/tasks`
            : `/axarium/${companyId}/tasks?status=${s.value}`;
          return (
            <Link key={s.value} href={href} style={{ padding: "0.3rem 0.75rem", borderRadius: 999, fontSize: "0.8rem", fontWeight: isActive ? 600 : 400, background: isActive ? "#111827" : "#f3f4f6", color: isActive ? "#fff" : "#4b5563", textDecoration: "none" }}>
              {s.label}
            </Link>
          );
        })}
      </div>

      {/* Table */}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {issues.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}>
            No tasks found.{" "}
            <Link href={`/axarium/${companyId}/tasks/new`} style={{ color: "#2563eb" }}>Create one</Link>.
          </div>
        ) : (
          issues.map((issue, i) => {
            const assigneeAgent = issue.assigneeAgentId ? agentMap.get(issue.assigneeAgentId) : null;
            return (
              <Link
                key={issue.id}
                href={`/axarium/${companyId}/tasks/${issue.id}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "0.875rem 1.25rem",
                  borderBottom: i < issues.length - 1 ? "1px solid #f3f4f6" : "none",
                  textDecoration: "none",
                  color: "#111827",
                }}
              >
                <span style={{ color: priorityColor[issue.priority] ?? "#6b7280", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", flexShrink: 0, width: 50, letterSpacing: "0.03em" }}>
                  {issue.priority.slice(0, 3).toUpperCase()}
                </span>
                <span style={{ fontFamily: "monospace", fontSize: "0.78rem", color: "#9ca3af", flexShrink: 0 }}>{issue.identifier}</span>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.875rem" }}>{issue.title}</span>
                {assigneeAgent && (
                  <span style={{ color: "#6b7280", fontSize: "0.78rem", flexShrink: 0 }}>{assigneeAgent.name}</span>
                )}
                <StatusBadge status={issue.status} />
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
