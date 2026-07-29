// New task form.
"use client";

import React, { useState, useEffect } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Agent { id: string; name: string; title: string | null }

export default function NewTaskPage({ params }: { params: Promise<{ companyId: string }> }) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("todo");
  const [priority, setPriority] = useState("medium");
  const [assigneeAgentId, setAssigneeAgentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    params.then(p => {
      setCompanyId(p.companyId);
      fetch(apiPath(`/api/axarium/companies/${p.companyId}/agents`))
        .then(r => r.json())
        .then((d: { agents?: Agent[] }) => setAgents(d.agents ?? []))
        .catch(() => {});
    });
  }, [params]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}/issues`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          status,
          priority,
          assigneeAgentId: assigneeAgentId || undefined,
        }),
      });
      const data = await res.json() as { id?: string; error?: { message: string } };
      if (!res.ok) { setError(data.error?.message ?? "Failed to create task"); return; }
      router.push(`/axarium/${companyId}/tasks/${data.id}`);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const label: React.CSSProperties = { display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem", color: "#374151" };
  const inputStyle: React.CSSProperties = { width: "100%", padding: "0.5rem 0.75rem", border: "1px solid #d1d5db", borderRadius: 6, fontSize: "0.9rem", outline: "none", boxSizing: "border-box" };

  return (
    <div style={{ padding: "2rem", maxWidth: 640, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <Link href={companyId ? `/axarium/${companyId}/tasks` : "/axarium"} style={{ color: "#6b7280", fontSize: "0.85rem", textDecoration: "none" }}>← Tasks</Link>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0.75rem 0 0", color: "#111827" }}>New task</h1>
      </div>

      <form onSubmit={handleSubmit} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div>
          <label style={label}>Title</label>
          <input style={inputStyle} value={title} onChange={e => setTitle(e.target.value)} required maxLength={300} placeholder="Task title" autoFocus />
        </div>
        <div>
          <label style={label}>Description <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
          <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 100 }} value={description} onChange={e => setDescription(e.target.value)} maxLength={20000} placeholder="Describe what needs to be done…" />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div>
            <label style={label}>Status</label>
            <select style={inputStyle} value={status} onChange={e => setStatus(e.target.value)}>
              {["backlog", "todo", "in_progress", "in_review", "blocked", "done", "cancelled"].map(s => (
                <option key={s} value={s}>{s.replace("_", " ")}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={label}>Priority</label>
            <select style={inputStyle} value={priority} onChange={e => setPriority(e.target.value)}>
              {["critical", "high", "medium", "low"].map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label style={label}>Assignee <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
          <select style={inputStyle} value={assigneeAgentId} onChange={e => setAssigneeAgentId(e.target.value)}>
            <option value="">Unassigned</option>
            {agents.map(a => (
              <option key={a.id} value={a.id}>{a.name}{a.title ? ` — ${a.title}` : ""}</option>
            ))}
          </select>
        </div>

        {error && <p style={{ color: "#dc2626", fontSize: "0.875rem", background: "#fef2f2", border: "1px solid #fecaca", padding: "0.5rem 0.75rem", borderRadius: 6, margin: 0 }}>{error}</p>}

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button type="submit" disabled={saving || !title.trim()} style={{ background: saving ? "#6b7280" : "#111827", color: "#fff", border: "none", borderRadius: 6, padding: "0.625rem 1.25rem", fontSize: "0.9rem", fontWeight: 500, cursor: saving ? "not-allowed" : "pointer" }}>
            {saving ? "Creating…" : "Create task"}
          </button>
          <Link href={companyId ? `/axarium/${companyId}/tasks` : "/axarium"} style={{ padding: "0.625rem 1rem", borderRadius: 6, fontSize: "0.9rem", color: "#4b5563", textDecoration: "none", border: "1px solid #e5e7eb" }}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
