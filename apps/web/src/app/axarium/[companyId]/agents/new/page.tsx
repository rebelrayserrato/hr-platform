// New agent form.
"use client";

import React, { useState, useEffect } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Agent { id: string; name: string; title: string | null }

export default function NewAgentPage({ params }: { params: Promise<{ companyId: string }> }) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [responsibilities, setResponsibilities] = useState("");
  const [adapterType, setAdapterType] = useState("claude_local");
  const [managerAgentId, setManagerAgentId] = useState("");
  const [monthlyBudget, setMonthlyBudget] = useState("");
  const [heartbeatEnabled, setHeartbeatEnabled] = useState(false);
  const [heartbeatSchedule, setHeartbeatSchedule] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    params.then(p => {
      setCompanyId(p.companyId);
      // Pre-fill the manager when arriving from an org-chart "Add subordinate".
      const preManager = new URLSearchParams(window.location.search).get("managerId");
      if (preManager) setManagerAgentId(preManager);
      fetch(apiPath(`/api/axarium/companies/${p.companyId}/agents`))
        .then(r => r.json())
        .then((d: { agents?: Agent[] }) => setAgents(d.agents ?? []))
        .catch(() => {});
    });
  }, [params]);

  // Auto-generate slug from name.
  function handleNameChange(v: string) {
    setName(v);
    setSlug(v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}/agents`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          title: title.trim() || undefined,
          description: description.trim() || undefined,
          responsibilities: responsibilities.trim() || undefined,
          adapterType: adapterType.trim(),
          managerAgentId: managerAgentId || undefined,
          monthlyBudget: monthlyBudget ? parseFloat(monthlyBudget) : undefined,
          heartbeatEnabled,
          heartbeatSchedule: heartbeatSchedule.trim() || undefined,
          status: "active",
        }),
      });
      const data = await res.json() as { id?: string; error?: { message: string } };
      if (!res.ok) { setError(data.error?.message ?? "Failed to create agent"); return; }
      router.push(`/axarium/${companyId}/agents/${data.id}`);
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
        <Link href={companyId ? `/axarium/${companyId}/agents` : "/axarium"} style={{ color: "#6b7280", fontSize: "0.85rem", textDecoration: "none" }}>← Agents</Link>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0.75rem 0 0", color: "#111827" }}>New agent</h1>
      </div>

      <form onSubmit={handleSubmit} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        {/* Identity */}
        <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 600, fontSize: "0.875rem", color: "#374151", marginBottom: "0.75rem" }}>Identity</legend>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <label style={label}>Name</label>
              <input style={inputStyle} value={name} onChange={e => handleNameChange(e.target.value)} required maxLength={200} placeholder="Frontend Engineer" autoFocus />
            </div>
            <div>
              <label style={label}>Slug</label>
              <input style={inputStyle} value={slug} onChange={e => setSlug(e.target.value)} required pattern="[a-z0-9][a-z0-9\-]{0,63}" maxLength={64} placeholder="frontend-engineer" />
              <p style={{ color: "#9ca3af", fontSize: "0.78rem", marginTop: "0.25rem" }}>Lowercase, hyphen-separated identifier.</p>
            </div>
            <div>
              <label style={label}>Title <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
              <input style={inputStyle} value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="Senior Frontend Engineer" />
            </div>
            <div>
              <label style={label}>Description <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
              <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 80 }} value={description} onChange={e => setDescription(e.target.value)} maxLength={4000} placeholder="What this agent does…" />
            </div>
            <div>
              <label style={label}>Responsibilities <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
              <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 80 }} value={responsibilities} onChange={e => setResponsibilities(e.target.value)} maxLength={8000} placeholder="List of responsibilities…" />
            </div>
          </div>
        </fieldset>

        {/* Organization */}
        <fieldset style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
          <legend style={{ fontWeight: 600, fontSize: "0.875rem", color: "#374151", padding: "0 0.25rem" }}>Organization</legend>
          <div>
            <label style={label}>Manager <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
            <select style={inputStyle} value={managerAgentId} onChange={e => setManagerAgentId(e.target.value)}>
              <option value="">No manager (top-level)</option>
              {agents.map(a => (
                <option key={a.id} value={a.id}>{a.name}{a.title ? ` — ${a.title}` : ""}</option>
              ))}
            </select>
          </div>
        </fieldset>

        {/* Execution */}
        <fieldset style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
          <legend style={{ fontWeight: 600, fontSize: "0.875rem", color: "#374151", padding: "0 0.25rem" }}>Execution</legend>
          <div>
            <label style={label}>Adapter type</label>
            <select style={inputStyle} value={adapterType} onChange={e => setAdapterType(e.target.value)}>
              <option value="claude_local">claude_local</option>
              <option value="bash">bash</option>
              <option value="http">http</option>
              <option value="noop">noop</option>
            </select>
          </div>
        </fieldset>

        {/* Schedule */}
        <fieldset style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
          <legend style={{ fontWeight: 600, fontSize: "0.875rem", color: "#374151", padding: "0 0.25rem" }}>Schedule</legend>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem", cursor: "pointer" }}>
            <input type="checkbox" checked={heartbeatEnabled} onChange={e => setHeartbeatEnabled(e.target.checked)} />
            <span style={{ fontSize: "0.875rem" }}>Enable heartbeat</span>
          </label>
          {heartbeatEnabled && (
            <div>
              <label style={label}>Schedule (cron)</label>
              <input style={inputStyle} value={heartbeatSchedule} onChange={e => setHeartbeatSchedule(e.target.value)} placeholder="0 */4 * * *" maxLength={200} />
            </div>
          )}
        </fieldset>

        {/* Finance */}
        <fieldset style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
          <legend style={{ fontWeight: 600, fontSize: "0.875rem", color: "#374151", padding: "0 0.25rem" }}>Finance</legend>
          <div>
            <label style={label}>Monthly budget (USD) <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
            <input style={inputStyle} type="number" min="0" step="0.01" value={monthlyBudget} onChange={e => setMonthlyBudget(e.target.value)} placeholder="100.00" />
          </div>
        </fieldset>

        {error && <p style={{ color: "#dc2626", fontSize: "0.875rem", background: "#fef2f2", border: "1px solid #fecaca", padding: "0.5rem 0.75rem", borderRadius: 6, margin: 0 }}>{error}</p>}

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button type="submit" disabled={saving || !name.trim() || !slug.trim()} style={{ background: saving ? "#6b7280" : "#111827", color: "#fff", border: "none", borderRadius: 6, padding: "0.625rem 1.25rem", fontSize: "0.9rem", fontWeight: 500, cursor: saving ? "not-allowed" : "pointer" }}>
            {saving ? "Creating…" : "Create agent"}
          </button>
          <Link href={companyId ? `/axarium/${companyId}/agents` : "/axarium"} style={{ padding: "0.625rem 1rem", borderRadius: 6, fontSize: "0.9rem", color: "#4b5563", textDecoration: "none", border: "1px solid #e5e7eb" }}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
