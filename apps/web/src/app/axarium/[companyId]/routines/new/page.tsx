"use client";
import React, { useState, useEffect } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Agent { id: string; name: string; title: string | null }

export default function NewRoutinePage({ params }: { params: Promise<{ companyId: string }> }) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [ownerAgentId, setOwnerAgentId] = useState("");
  const [schedule, setSchedule] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [enabled, setEnabled] = useState(true);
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
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}/routines`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          ownerAgentId: ownerAgentId || undefined,
          schedule: schedule.trim() || undefined,
          timezone: timezone.trim() || "UTC",
          enabled,
        }),
      });
      const data = await res.json() as { id?: string; error?: { message: string } };
      if (!res.ok) { setError(data.error?.message ?? "Failed to create routine"); return; }
      router.push(`/axarium/${companyId}/routines`);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const label: React.CSSProperties = { display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem", color: "#374151" };
  const inputStyle: React.CSSProperties = { width: "100%", padding: "0.5rem 0.75rem", border: "1px solid #d1d5db", borderRadius: 6, fontSize: "0.9rem", outline: "none", boxSizing: "border-box" };

  return (
    <div style={{ padding: "2rem", maxWidth: 600, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <Link href={companyId ? `/axarium/${companyId}/routines` : "/axarium"} style={{ color: "#6b7280", fontSize: "0.85rem", textDecoration: "none" }}>← Routines</Link>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0.75rem 0 0", color: "#111827" }}>New routine</h1>
      </div>
      <form onSubmit={handleSubmit} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div>
          <label style={label}>Name</label>
          <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} required maxLength={200} placeholder="Daily digest" autoFocus />
        </div>
        <div>
          <label style={label}>Description <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
          <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 80 }} value={description} onChange={e => setDescription(e.target.value)} maxLength={4000} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div>
            <label style={label}>Owner agent <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
            <select style={inputStyle} value={ownerAgentId} onChange={e => setOwnerAgentId(e.target.value)}>
              <option value="">None</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label style={label}>Timezone</label>
            <input style={inputStyle} value={timezone} onChange={e => setTimezone(e.target.value)} maxLength={100} placeholder="UTC" />
          </div>
        </div>
        <div>
          <label style={label}>Schedule (cron) <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
          <input style={{ ...inputStyle, fontFamily: "monospace" }} value={schedule} onChange={e => setSchedule(e.target.value)} maxLength={200} placeholder="0 */4 * * *" />
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", marginTop: "0.25rem" }}>e.g. <code>0 8 * * *</code> = every day at 8am</p>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
          <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
          <span style={{ fontSize: "0.875rem" }}>Enable immediately</span>
        </label>

        {error && <p style={{ color: "#dc2626", fontSize: "0.875rem", background: "#fef2f2", border: "1px solid #fecaca", padding: "0.5rem 0.75rem", borderRadius: 6, margin: 0 }}>{error}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button type="submit" disabled={saving || !name.trim()} style={{ background: saving ? "#6b7280" : "#111827", color: "#fff", border: "none", borderRadius: 6, padding: "0.625rem 1.25rem", fontSize: "0.9rem", fontWeight: 500, cursor: saving ? "not-allowed" : "pointer" }}>
            {saving ? "Creating…" : "Create routine"}
          </button>
          <Link href={companyId ? `/axarium/${companyId}/routines` : "/axarium"} style={{ padding: "0.625rem 1rem", borderRadius: 6, fontSize: "0.9rem", color: "#4b5563", textDecoration: "none", border: "1px solid #e5e7eb" }}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
