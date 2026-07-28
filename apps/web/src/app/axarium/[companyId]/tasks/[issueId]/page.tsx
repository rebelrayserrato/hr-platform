// Task detail page — editable title/description, metadata selectors, threaded
// comments, and Runs / Activity sections. The route param may be a UUID or the
// company-scoped identifier (e.g. AXR-42); both resolve to the same task.
import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { prisma } from "@hr/db";

import { listComments } from "@/lib/axarium/comments";
import { listAgents } from "@/lib/axarium/agents";
import { resolvePrincipal } from "@/lib/axarium/http";
import { requireCompanyAccess } from "@/lib/axarium/authz";
import { TaskDetailActions } from "./TaskDetailActions";
import {
  EditableDescription,
  EditableTitle,
  TaskSidebarControls,
} from "./TaskEditControls";

export const dynamic = "force-dynamic";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ companyId: string; issueId: string }>;
}) {
  const { companyId, issueId } = await params;
  const principal = await resolvePrincipal();
  await requireCompanyAccess(prisma, companyId, principal);

  // Support both the UUID and the human identifier (AXR-42) in the URL.
  const issue = await prisma.axIssue.findFirst({
    where: { companyId, OR: [{ id: issueId }, { identifier: issueId }] },
  });
  if (!issue) redirect(`/axarium/${companyId}/tasks`);

  const [comments, agents] = await Promise.all([
    listComments(prisma, companyId, issue.id),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const parent = issue.parentIssueId
    ? await prisma.axIssue.findFirst({
        where: { companyId, id: issue.parentIssueId },
        select: { id: true, identifier: true, title: true },
      })
    : null;

  return (
    <div style={{ padding: "2rem", maxWidth: 880, margin: "0 auto" }}>
      {/* Breadcrumb: Tasks > [Project] > [Identifier] */}
      <div
        style={{
          marginBottom: "1.25rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          color: "#6b7280",
          fontSize: "0.85rem",
        }}
      >
        <Link
          href={`/axarium/${companyId}/tasks`}
          style={{ color: "#6b7280", textDecoration: "none" }}
        >
          Tasks
        </Link>
        <span>›</span>
        <span style={{ fontFamily: "monospace" }}>{issue.identifier}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 260px", gap: "1.5rem" }}>
        {/* Main column */}
        <div>
          <EditableTitle companyId={companyId} issueId={issue.id} initial={issue.title} />
          <EditableDescription
            companyId={companyId}
            issueId={issue.id}
            initial={issue.description}
          />

          {/* Discussion */}
          <div>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, margin: "0 0 1rem", color: "#111827" }}>
              Discussion ({comments.length})
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {comments.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: "#fff",
                    border: "1px solid #e5e7eb",
                    borderRadius: 8,
                    padding: "0.875rem 1rem",
                  }}
                >
                  <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginBottom: "0.5rem" }}>
                    <span style={{ fontWeight: 500, fontSize: "0.8rem", color: "#374151" }}>
                      {c.authorType === "agent" && agentMap.get(c.authorId ?? "")
                        ? agentMap.get(c.authorId!)!.name
                        : c.authorType}
                    </span>
                    <span style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                      {new Date(c.createdAt).toLocaleString()}
                      {c.editedAt ? " (edited)" : ""}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.875rem", color: "#374151", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                    {c.body}
                  </p>
                  {c.authorType === "user" && c.authorId === principal.userId && (
                    <TaskDetailActions
                      companyId={companyId}
                      issueId={issue.id}
                      userId={principal.userId}
                      comment={{ id: c.id, body: c.body }}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* New comment */}
            <TaskDetailActions companyId={companyId} issueId={issue.id} userId={principal.userId} />
          </div>

          {/* Runs (Wave 1A runs may not be merged here — empty state OK) */}
          <Section title="Runs">
            <EmptyRow>No runs for this task yet.</EmptyRow>
          </Section>

          {/* Activity feed */}
          <Section title="Activity">
            <EmptyRow>No activity recorded yet.</EmptyRow>
          </Section>
        </div>

        {/* Right sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <TaskSidebarControls
            companyId={companyId}
            issueId={issue.id}
            initialStatus={issue.status}
            initialPriority={issue.priority}
            initialAssignee={issue.assigneeAgentId}
            initialDueAt={issue.dueAt ? issue.dueAt.toISOString() : null}
            agents={agents.map((a) => ({ id: a.id, name: a.name, title: a.title }))}
          />

          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <ReadField label="Identifier">
              <span style={{ fontFamily: "monospace", fontSize: "0.82rem", color: "#6b7280" }}>
                {issue.identifier}
              </span>
            </ReadField>
            {parent && (
              <ReadField label="Parent task">
                <Link
                  href={`/axarium/${companyId}/tasks/${parent.id}`}
                  style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.82rem" }}
                >
                  {parent.identifier}
                </Link>
              </ReadField>
            )}
            <ReadField label="Created">
              <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>
                {new Date(issue.createdAt).toLocaleDateString()}
              </span>
            </ReadField>
            <ReadField label="Updated">
              <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>
                {new Date(issue.updatedAt).toLocaleString()}
              </span>
            </ReadField>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: "2rem" }}>
      <h2 style={{ fontSize: "1rem", fontWeight: 600, margin: "0 0 0.75rem", color: "#111827" }}>
        {title}
      </h2>
      {children}
    </div>
  );
}

function EmptyRow({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px dashed #e5e7eb",
        borderRadius: 8,
        padding: "1.25rem",
        color: "#9ca3af",
        fontSize: "0.85rem",
        textAlign: "center",
      }}
    >
      {children}
    </div>
  );
}

function ReadField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "0.375rem 0",
        borderBottom: "1px solid #f3f4f6",
      }}
    >
      <span style={{ fontSize: "0.75rem", color: "#9ca3af", fontWeight: 500 }}>{label}</span>
      {children}
    </div>
  );
}
