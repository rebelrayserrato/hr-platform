"use client";

// Client-side editable controls for the task detail page: inline title,
// description editor, and the status / priority / assignee selectors. Each
// selector is optimistic — it updates immediately and PATCHes the issue; on a
// 422 (invalid status transition) or any error it reverts and shows an inline
// message. Server data is re-fetched via router.refresh() on success.
import React, { useState } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";

const STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "cancelled",
] as const;

const STATUS_COLOR: Record<string, string> = {
  backlog: "#6b7280",
  todo: "#2563eb",
  in_progress: "#15803d",
  in_review: "#a16207",
  blocked: "#b91c1c",
  done: "#166534",
  cancelled: "#9ca3af",
};

// Repo priority enum is critical|high|medium|low; label `critical` as Urgent.
const PRIORITIES: { value: string; label: string; color: string }[] = [
  { value: "critical", label: "🔴 Urgent", color: "#dc2626" },
  { value: "high", label: "🟠 High", color: "#ea580c" },
  { value: "medium", label: "🟡 Medium", color: "#ca8a04" },
  { value: "low", label: "🔵 Low", color: "#6b7280" },
];

interface Agent {
  id: string;
  name: string;
  title?: string | null;
}

async function patchIssue(
  companyId: string,
  issueId: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      apiPath(`/api/axarium/companies/${companyId}/issues/${issueId}`),
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    return { ok: false, error: data.error?.message ?? "Update failed" };
  } catch {
    return { ok: false, error: "Network error" };
  }
}

const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.35rem 0.5rem",
  border: "1px solid #d1d5db",
  borderRadius: 6,
  fontSize: "0.82rem",
  background: "#fff",
  outline: "none",
  boxSizing: "border-box",
};

function ErrorText({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <p style={{ color: "#dc2626", fontSize: "0.72rem", margin: "0.25rem 0 0" }}>
      {msg}
    </p>
  );
}

export function EditableTitle({
  companyId,
  issueId,
  initial,
}: {
  companyId: string;
  issueId: string;
  initial: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function commit() {
    const next = draft.trim();
    setEditing(false);
    if (!next || next === value) {
      setDraft(value);
      return;
    }
    setSaving(true);
    const prev = value;
    setValue(next);
    const res = await patchIssue(companyId, issueId, { title: next });
    setSaving(false);
    if (!res.ok) {
      setValue(prev);
      setDraft(prev);
      setError(res.error ?? "Failed to save title");
      return;
    }
    setError(null);
    router.refresh();
  }

  if (editing) {
    return (
      <div style={{ marginBottom: "0.75rem" }}>
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          maxLength={300}
          style={{
            width: "100%",
            fontSize: "1.375rem",
            fontWeight: 700,
            color: "#111827",
            border: "1px solid #d1d5db",
            borderRadius: 6,
            padding: "0.25rem 0.5rem",
            boxSizing: "border-box",
            outline: "none",
          }}
        />
        <ErrorText msg={error} />
      </div>
    );
  }

  return (
    <h1
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title="Click to edit"
      style={{
        fontSize: "1.375rem",
        fontWeight: 700,
        margin: "0 0 0.75rem",
        color: "#111827",
        lineHeight: 1.3,
        cursor: "text",
        opacity: saving ? 0.6 : 1,
      }}
    >
      {value}
      <ErrorText msg={error} />
    </h1>
  );
}

export function EditableDescription({
  companyId,
  issueId,
  initial,
}: {
  companyId: string;
  issueId: string;
  initial: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial ?? "");
  const [draft, setDraft] = useState(initial ?? "");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function commit() {
    setEditing(false);
    if (draft === value) return;
    setSaving(true);
    const prev = value;
    setValue(draft);
    const res = await patchIssue(companyId, issueId, {
      description: draft.trim() ? draft : null,
    });
    setSaving(false);
    if (!res.ok) {
      setValue(prev);
      setDraft(prev);
      setError(res.error ?? "Failed to save description");
      return;
    }
    setError(null);
    router.refresh();
  }

  if (editing) {
    return (
      <div style={{ marginBottom: "1.5rem" }}>
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          maxLength={20000}
          style={{
            width: "100%",
            minHeight: 120,
            padding: "1rem 1.25rem",
            border: "1px solid #d1d5db",
            borderRadius: 8,
            fontSize: "0.9rem",
            lineHeight: 1.7,
            resize: "vertical",
            boxSizing: "border-box",
            outline: "none",
          }}
        />
        <ErrorText msg={error} />
      </div>
    );
  }

  return (
    <div
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title="Click to edit"
      style={{
        color: value ? "#374151" : "#9ca3af",
        fontSize: "0.9rem",
        lineHeight: 1.7,
        marginBottom: "1.5rem",
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: "1rem 1.25rem",
        whiteSpace: "pre-wrap",
        cursor: "text",
        opacity: saving ? 0.6 : 1,
      }}
    >
      {value || "Add a description…"}
      <ErrorText msg={error} />
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ padding: "0.4rem 0", borderBottom: "1px solid #f3f4f6" }}>
      <div
        style={{
          fontSize: "0.72rem",
          color: "#9ca3af",
          fontWeight: 600,
          marginBottom: "0.3rem",
          textTransform: "uppercase",
          letterSpacing: "0.03em",
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}

export function TaskSidebarControls({
  companyId,
  issueId,
  initialStatus,
  initialPriority,
  initialAssignee,
  initialDueAt,
  agents,
}: {
  companyId: string;
  issueId: string;
  initialStatus: string;
  initialPriority: string;
  initialAssignee: string | null;
  initialDueAt: string | null;
  agents: Agent[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState(initialPriority);
  const [assignee, setAssignee] = useState(initialAssignee ?? "");
  const [due, setDue] = useState(initialDueAt ? initialDueAt.slice(0, 10) : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function apply(
    body: Record<string, unknown>,
    revert: () => void,
  ) {
    setBusy(true);
    setError(null);
    const res = await patchIssue(companyId, issueId, body);
    setBusy(false);
    if (!res.ok) {
      revert();
      setError(res.error ?? "Update failed");
      return;
    }
    router.refresh();
  }

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: "1rem",
        opacity: busy ? 0.7 : 1,
      }}
    >
      <Field label="Status">
        <select
          value={status}
          onChange={(e) => {
            const prev = status;
            const next = e.target.value;
            setStatus(next);
            apply({ status: next }, () => setStatus(prev));
          }}
          style={{
            ...selectStyle,
            color: STATUS_COLOR[status] ?? "#111827",
            fontWeight: 600,
          }}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Priority">
        <select
          value={priority}
          onChange={(e) => {
            const prev = priority;
            const next = e.target.value;
            setPriority(next);
            apply({ priority: next }, () => setPriority(prev));
          }}
          style={selectStyle}
        >
          {PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Assignee">
        <select
          value={assignee}
          onChange={(e) => {
            const prev = assignee;
            const next = e.target.value;
            setAssignee(next);
            apply(
              { assigneeAgentId: next ? next : null },
              () => setAssignee(prev),
            );
          }}
          style={selectStyle}
        >
          <option value="">Unassigned</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
              {a.title ? ` — ${a.title}` : ""}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Due date">
        <input
          type="date"
          value={due}
          onChange={(e) => {
            const prev = due;
            const next = e.target.value;
            setDue(next);
            apply(
              {
                dueAt: next ? new Date(next).toISOString() : null,
              },
              () => setDue(prev),
            );
          }}
          style={selectStyle}
        />
      </Field>

      <ErrorText msg={error} />
    </div>
  );
}
