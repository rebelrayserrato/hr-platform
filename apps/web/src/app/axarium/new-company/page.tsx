// Create a new Axarium company.
"use client";

import React, { useState } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewCompanyPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");
  const [mission, setMission] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(apiPath("/api/axarium/companies"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), issuePrefix: prefix.toUpperCase().trim(), mission: mission.trim() || undefined }),
      });
      const data = await res.json() as { id?: string; error?: { message: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Failed to create company");
        return;
      }
      router.push(`/axarium/${data.id}`);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const label: React.CSSProperties = { display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem", color: "#374151" };
  const input: React.CSSProperties = { width: "100%", padding: "0.5rem 0.75rem", border: "1px solid #d1d5db", borderRadius: 6, fontSize: "0.9rem", outline: "none", boxSizing: "border-box" };

  return (
    <main style={{ minHeight: "100vh", background: "#f9fafb", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <div style={{ maxWidth: 440, width: "100%", background: "#fff", borderRadius: 10, border: "1px solid #e5e7eb", padding: "2rem" }}>
        <div style={{ marginBottom: "1.5rem" }}>
          <Link href="/axarium" style={{ color: "#6b7280", fontSize: "0.85rem", textDecoration: "none" }}>← Back</Link>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0.75rem 0 0.25rem", color: "#111827" }}>Create company</h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>Your company is the top-level workspace for agents and tasks.</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div>
            <label style={label}>Company name</label>
            <input style={input} value={name} onChange={e => setName(e.target.value)} required maxLength={200} placeholder="Acme Corp" />
          </div>
          <div>
            <label style={label}>Issue prefix</label>
            <input style={input} value={prefix} onChange={e => setPrefix(e.target.value.toUpperCase())} required pattern="[A-Z][A-Z0-9]{1,9}" maxLength={10} placeholder="AXR" />
            <p style={{ color: "#9ca3af", fontSize: "0.78rem", marginTop: "0.25rem" }}>2–10 uppercase letters/digits. Used to mint identifiers like <code>AXR-1042</code>.</p>
          </div>
          <div>
            <label style={label}>Mission <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span></label>
            <textarea style={{ ...input, resize: "vertical", minHeight: 80 }} value={mission} onChange={e => setMission(e.target.value)} maxLength={4000} placeholder="Our mission is to…" />
          </div>

          {error && (
            <p style={{ color: "#dc2626", fontSize: "0.875rem", background: "#fef2f2", border: "1px solid #fecaca", padding: "0.5rem 0.75rem", borderRadius: 6, margin: 0 }}>
              {error}
            </p>
          )}

          <button type="submit" disabled={saving || !name.trim() || !prefix.trim()} style={{ background: saving ? "#6b7280" : "#111827", color: "#fff", border: "none", borderRadius: 6, padding: "0.625rem 1.25rem", fontSize: "0.9rem", fontWeight: 500, cursor: saving ? "not-allowed" : "pointer" }}>
            {saving ? "Creating…" : "Create company"}
          </button>
        </form>
      </div>
    </main>
  );
}
