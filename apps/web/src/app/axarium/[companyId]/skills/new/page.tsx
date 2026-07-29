"use client";
import React, { useState, useEffect } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewSkillPage({ params }: { params: Promise<{ companyId: string }> }) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [version, setVersion] = useState("1.0.0");
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    params.then(p => setCompanyId(p.companyId));
  }, [params]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}/skills`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          content: content.trim(),
          version: version.trim() || "1.0.0",
          source: source.trim() || undefined,
          status: "draft",
        }),
      });
      const data = await res.json() as { id?: string; error?: { message: string } };
      if (!res.ok) { setError(data.error?.message ?? "Failed to create skill"); return; }
      router.push(`/axarium/${companyId}/skills`);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const label: React.CSSProperties = { display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem", color: "#374151" };
  const inputStyle: React.CSSProperties = { width: "100%", padding: "0.5rem 0.75rem", border: "1px solid #d1d5db", borderRadius: 6, fontSize: "0.9rem", outline: "none", boxSizing: "border-box" };

  return (
    <div style={{ padding: "2rem", maxWidth: 680, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <Link href={companyId ? `/axarium/${companyId}/skills` : "/axarium"} style={{ color: "#6b7280", fontSize: "0.85rem", textDecoration: "none" }}>← Skills</Link>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0.75rem 0 0", color: "#111827" }}>New skill</h1>
      </div>
      <form onSubmit={handleSubmit} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: "1rem", alignItems: "end" }}>
          <div>
            <label style={label}>Name</label>
            <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} required maxLength={200} placeholder="Code Review" autoFocus />
          </div>
          <div style={{ width: 90 }}>
            <label style={label}>Version</label>
            <input style={inputStyle} value={version} onChange={e => setVersion(e.target.value)} maxLength={50} placeholder="1.0.0" />
          </div>
          <div style={{ width: 120 }}>
            <label style={label}>Source</label>
            <input style={inputStyle} value={source} onChange={e => setSource(e.target.value)} maxLength={200} placeholder="manual" />
          </div>
        </div>
        <div>
          <label style={label}>Description <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
          <input style={inputStyle} value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} />
        </div>
        <div>
          <label style={label}>Content</label>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 240, fontFamily: "monospace", fontSize: "0.85rem" }}
            value={content}
            onChange={e => setContent(e.target.value)}
            required
            maxLength={50000}
            placeholder="# Skill instructions&#10;&#10;Describe what an agent should do when using this skill…"
          />
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", marginTop: "0.25rem" }}>{content.length} / 50 000 chars</p>
        </div>

        {error && <p style={{ color: "#dc2626", fontSize: "0.875rem", background: "#fef2f2", border: "1px solid #fecaca", padding: "0.5rem 0.75rem", borderRadius: 6, margin: 0 }}>{error}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button type="submit" disabled={saving || !name.trim() || !content.trim()} style={{ background: saving ? "#6b7280" : "#111827", color: "#fff", border: "none", borderRadius: 6, padding: "0.625rem 1.25rem", fontSize: "0.9rem", fontWeight: 500, cursor: saving ? "not-allowed" : "pointer" }}>
            {saving ? "Creating…" : "Create skill"}
          </button>
          <Link href={companyId ? `/axarium/${companyId}/skills` : "/axarium"} style={{ padding: "0.625rem 1rem", borderRadius: 6, fontSize: "0.9rem", color: "#4b5563", textDecoration: "none", border: "1px solid #e5e7eb" }}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
