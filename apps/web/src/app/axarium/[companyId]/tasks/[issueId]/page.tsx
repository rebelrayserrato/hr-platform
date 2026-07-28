// Task detail page — shows task info, threaded comments.
import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { prisma } from "@hr/db";

import { getIssue } from "@/lib/axarium/issues";
import { listComments } from "@/lib/axarium/comments";
import { listAgents } from "@/lib/axarium/agents";
import { resolvePrincipal } from "@/lib/axarium/http";
import { TaskDetailActions } from "./TaskDetailActions";

export const dynamic = "force-dynamic";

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
    <span style={{ background: c.bg, color: c.text, padding: "0.25rem 0.75rem", borderRadius: 999, fontSize: "0.8rem", fontWeight: 500 }}>
      {status.replace("_", " ")}
    </span>
  );
}

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ companyId: string; issueId: string }>;
}) {
  const { companyId, issueId } = await params;
  const principal = await resolvePrincipal();

  const issue = await getIssue(prisma, companyId, issueId);
  if (!issue) redirect(`/axarium/${companyId}/tasks`);

  const [comments, agents] = await Promise.all([
    listComments(prisma, companyId, issueId),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map(a => [a.id, a]));
  const assigneeAgent = issue.assigneeAgentId ? agentMap.get(issue.assigneeAgentId) : null;

  return (
    <div style={{ padding: "2rem", maxWidth: 800, margin: "0 auto" }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem", color: "#6b7280", fontSize: "0.85rem" }}>
        <Link href={`/axarium/${companyId}/tasks`} style={{ color: "#6b7280", textDecoration: "none" }}>Tasks</Link>
        <span>›</span>
        <span style={{ fontFamily: "monospace" }}>{issue.identifier}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 240px", gap: "1.5rem" }}>
        {/* Main content */}
        <div>
          <h1 style={{ fontSize: "1.375rem", fontWeight: 700, margin: "0 0 0.75rem", color: "#111827", lineHeight: 1.3 }}>
            {issue.title}
          </h1>

          {issue.description && (
            <div style={{ color: "#374151", fontSize: "0.9rem", lineHeight: 1.7, marginBottom: "1.5rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem 1.25rem", whiteSpace: "pre-wrap" }}>
              {issue.description}
            </div>
          )}

          {/* Comments */}
          <div>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, margin: "0 0 1rem", color: "#111827" }}>
              Discussion ({comments.length})
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {comments.map(c => (
                <div key={c.id} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "0.875rem 1rem" }}>
                  <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginBottom: "0.5rem" }}>
                    <span style={{ fontWeight: 500, fontSize: "0.8rem", color: "#374151" }}>
                      {c.authorType === "agent" && agentMap.get(c.authorId ?? "") ? agentMap.get(c.authorId!)!.name : c.authorType}
                    </span>
                    <span style={{ color: "#9ca3af", fontSize: "0.75rem" }}>{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.875rem", color: "#374151", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{c.body}</p>
                </div>
              ))}
            </div>

            {/* Post comment form */}
            <TaskDetailActions companyId={companyId} issueId={issueId} userId={principal.userId} />
          </div>
        </div>

        {/* Sidebar metadata */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <Field label="Status"><StatusBadge status={issue.status} /></Field>
            <Field label="Priority">
              <span style={{ color: priorityColor[issue.priority] ?? "#6b7280", fontWeight: 500, fontSize: "0.85rem" }}>
                {issue.priority}
              </span>
            </Field>
            <Field label="Assignee">
              {assigneeAgent ? (
                <Link href={`/axarium/${companyId}/agents/${assigneeAgent.id}`} style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.85rem" }}>
                  {assigneeAgent.name}
                </Link>
              ) : <span style={{ color: "#9ca3af", fontSize: "0.85rem" }}>Unassigned</span>}
            </Field>
            <Field label="Identifier">
              <span style={{ fontFamily: "monospace", fontSize: "0.85rem", color: "#6b7280" }}>{issue.identifier}</span>
            </Field>
            {issue.dueAt && <Field label="Due"><span style={{ fontSize: "0.85rem" }}>{new Date(issue.dueAt).toLocaleDateString()}</span></Field>}
            <Field label="Created">
              <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>{new Date(issue.createdAt).toLocaleDateString()}</span>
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
      {children}
    </div>
  );
}
