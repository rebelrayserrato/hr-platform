"use client";

// Two modes:
//  - default (no `comment`): the new-comment composer at the bottom of the
//    discussion thread.
//  - with `comment`: inline Edit / Delete controls for the caller's own
//    comment (PATCH / DELETE .../comments/[commentId]).
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Pencil, Trash2 } from "lucide-react";

const commentsBase = (companyId: string, issueId: string) =>
  `/api/axarium/companies/${companyId}/issues/${issueId}/comments`;

export function TaskDetailActions({
  companyId,
  issueId,
  userId,
  comment,
}: {
  companyId: string;
  issueId: string;
  userId: string;
  comment?: { id: string; body: string };
}) {
  void userId;
  if (comment) {
    return (
      <OwnCommentControls
        companyId={companyId}
        issueId={issueId}
        comment={comment}
      />
    );
  }
  return <NewComment companyId={companyId} issueId={issueId} />;
}

function NewComment({
  companyId,
  issueId,
}: {
  companyId: string;
  issueId: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(commentsBase(companyId, issueId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const data = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Failed to post comment");
        return;
      }
      setBody("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleComment} style={{ marginTop: "1rem" }}>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Add a comment…"
        style={{
          width: "100%",
          padding: "0.75rem 1rem",
          border: "1px solid #d1d5db",
          borderRadius: 8,
          fontSize: "0.875rem",
          lineHeight: 1.5,
          resize: "vertical",
          minHeight: 80,
          boxSizing: "border-box",
          outline: "none",
        }}
        maxLength={20000}
      />
      {error && (
        <p style={{ color: "#dc2626", fontSize: "0.8rem", margin: "0.25rem 0 0" }}>
          {error}
        </p>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
        <button
          type="submit"
          disabled={saving || !body.trim()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            background: saving || !body.trim() ? "#e5e7eb" : "#111827",
            color: saving || !body.trim() ? "#9ca3af" : "#fff",
            border: "none",
            borderRadius: 6,
            padding: "0.5rem 1rem",
            fontSize: "0.875rem",
            fontWeight: 500,
            cursor: saving || !body.trim() ? "not-allowed" : "pointer",
          }}
        >
          <Send size={14} /> {saving ? "Posting…" : "Comment"}
        </button>
      </div>
    </form>
  );
}

function OwnCommentControls({
  companyId,
  issueId,
  comment,
}: {
  companyId: string;
  issueId: string;
  comment: { id: string; body: string };
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!draft.trim() || draft === comment.body) {
      setEditing(false);
      setDraft(comment.body);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${commentsBase(companyId, issueId)}/${comment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft.trim() }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        setError(d.error?.message ?? "Failed to save");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this comment?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${commentsBase(companyId, issueId)}/${comment.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError("Failed to delete");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  const linkBtn: React.CSSProperties = {
    background: "none",
    border: "none",
    padding: 0,
    display: "inline-flex",
    alignItems: "center",
    gap: "0.25rem",
    color: "#6b7280",
    fontSize: "0.72rem",
    cursor: busy ? "not-allowed" : "pointer",
  };

  if (editing) {
    return (
      <div style={{ marginTop: "0.5rem" }}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={20000}
          style={{
            width: "100%",
            padding: "0.5rem 0.75rem",
            border: "1px solid #d1d5db",
            borderRadius: 6,
            fontSize: "0.85rem",
            minHeight: 60,
            resize: "vertical",
            boxSizing: "border-box",
            outline: "none",
          }}
        />
        {error && (
          <p style={{ color: "#dc2626", fontSize: "0.72rem", margin: "0.2rem 0 0" }}>
            {error}
          </p>
        )}
        <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.4rem" }}>
          <button type="button" onClick={save} disabled={busy} style={{ ...linkBtn, color: "#2563eb" }}>
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setDraft(comment.body);
              setError(null);
            }}
            style={linkBtn}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
      <button type="button" onClick={() => setEditing(true)} style={linkBtn}>
        <Pencil size={12} /> Edit
      </button>
      <button type="button" onClick={remove} disabled={busy} style={linkBtn}>
        <Trash2 size={12} /> Delete
      </button>
      {error && <span style={{ color: "#dc2626", fontSize: "0.72rem" }}>{error}</span>}
    </div>
  );
}
