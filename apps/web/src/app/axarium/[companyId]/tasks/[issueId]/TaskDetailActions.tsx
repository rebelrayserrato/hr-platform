"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";

export function TaskDetailActions({
  companyId,
  issueId,
  userId,
}: {
  companyId: string;
  issueId: string;
  userId: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  void userId;

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/axarium/companies/${companyId}/issues/${issueId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const data = await res.json() as { error?: { message: string } };
      if (!res.ok) { setError(data.error?.message ?? "Failed to post comment"); return; }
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
        onChange={e => setBody(e.target.value)}
        placeholder="Add a comment…"
        style={{ width: "100%", padding: "0.75rem 1rem", border: "1px solid #d1d5db", borderRadius: 8, fontSize: "0.875rem", lineHeight: 1.5, resize: "vertical", minHeight: 80, boxSizing: "border-box", outline: "none" }}
        maxLength={20000}
      />
      {error && <p style={{ color: "#dc2626", fontSize: "0.8rem", margin: "0.25rem 0 0" }}>{error}</p>}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
        <button
          type="submit"
          disabled={saving || !body.trim()}
          style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: saving || !body.trim() ? "#e5e7eb" : "#111827", color: saving || !body.trim() ? "#9ca3af" : "#fff", border: "none", borderRadius: 6, padding: "0.5rem 1rem", fontSize: "0.875rem", fontWeight: 500, cursor: saving || !body.trim() ? "not-allowed" : "pointer" }}
        >
          <Send size={14} /> {saving ? "Posting…" : "Comment"}
        </button>
      </div>
    </form>
  );
}
