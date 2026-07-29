"use client";
// Company settings — edit general info and mission.
import React, { useState, useEffect } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Company {
  id: string;
  name: string;
  issuePrefix: string;
  description: string | null;
  mission: string | null;
  status: string;
}

export default function SettingsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState("");
  const [company, setCompany] = useState<Company | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [mission, setMission] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    params.then((p) => {
      setCompanyId(p.companyId);
      fetch(apiPath(`/api/axarium/companies/${p.companyId}`))
        .then((r) => r.json())
        .then((d: Company & { error?: unknown }) => {
          if (d.id) {
            setCompany(d);
            setName(d.name);
            setDescription(d.description ?? "");
            setMission(d.mission ?? "");
          }
        })
        .catch(() => {});
    });
  }, [params]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setError(null);
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          mission: mission.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Failed to save settings");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const label: React.CSSProperties = {
    display: "block",
    fontSize: "0.875rem",
    fontWeight: 500,
    marginBottom: "0.375rem",
    color: "#374151",
  };
  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "0.5rem 0.75rem",
    border: "1px solid #d1d5db",
    borderRadius: 6,
    fontSize: "0.9rem",
    outline: "none",
    boxSizing: "border-box",
  };

  return (
    <div style={{ padding: "2rem", maxWidth: 640, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>
          Settings
        </h1>
        {company && (
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            {company.issuePrefix} · {company.status}
          </p>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: "1.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
        }}
      >
        <div>
          <label style={label}>Company name</label>
          <input
            style={inputStyle}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={200}
            placeholder="Acme Corp"
          />
        </div>

        <div>
          <label style={label}>
            Description{" "}
            <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span>
          </label>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 80 }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            placeholder="A short description of this company…"
          />
        </div>

        <div>
          <label style={label}>
            Mission{" "}
            <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span>
          </label>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 120 }}
            value={mission}
            onChange={(e) => setMission(e.target.value)}
            maxLength={4000}
            placeholder="Our mission is to…"
          />
          <p style={{ color: "#9ca3af", fontSize: "0.78rem", marginTop: "0.25rem" }}>
            The mission is shared with agents as high-level context.
          </p>
        </div>

        {error && (
          <p
            style={{
              color: "#dc2626",
              fontSize: "0.875rem",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              padding: "0.5rem 0.75rem",
              borderRadius: 6,
              margin: 0,
            }}
          >
            {error}
          </p>
        )}

        {saved && (
          <p
            style={{
              color: "#15803d",
              fontSize: "0.875rem",
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              padding: "0.5rem 0.75rem",
              borderRadius: 6,
              margin: 0,
            }}
          >
            Settings saved.
          </p>
        )}

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            style={{
              background: saving ? "#6b7280" : "#111827",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "0.625rem 1.25rem",
              fontSize: "0.9rem",
              fontWeight: 500,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Saving…" : "Save settings"}
          </button>
          <Link
            href={companyId ? `/axarium/${companyId}` : "/axarium"}
            style={{
              padding: "0.625rem 1rem",
              borderRadius: 6,
              fontSize: "0.9rem",
              color: "#4b5563",
              textDecoration: "none",
              border: "1px solid #e5e7eb",
            }}
          >
            Cancel
          </Link>
        </div>
      </form>

      {company && (
        <div
          style={{
            marginTop: "1.5rem",
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 8,
            padding: "1rem 1.25rem",
          }}
        >
          <h2 style={{ fontSize: "0.875rem", fontWeight: 600, margin: "0 0 0.5rem", color: "#374151" }}>
            Company info
          </h2>
          <div style={{ display: "flex", gap: "1rem", fontSize: "0.8rem", color: "#6b7280" }}>
            <div>
              <span style={{ fontWeight: 500, color: "#374151" }}>Issue prefix: </span>
              <span style={{ fontFamily: "monospace" }}>{company.issuePrefix}</span>
            </div>
            <div>
              <span style={{ fontWeight: 500, color: "#374151" }}>ID: </span>
              <span style={{ fontFamily: "monospace" }}>{company.id.slice(0, 12)}…</span>
            </div>
          </div>
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", margin: "0.5rem 0 0" }}>
            The issue prefix cannot be changed after creation to preserve existing task identifiers.
          </p>
        </div>
      )}
    </div>
  );
}
