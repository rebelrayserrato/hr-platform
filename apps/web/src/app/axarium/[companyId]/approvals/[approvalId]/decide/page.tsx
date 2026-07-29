"use client";
// Approve or reject a governed action.
import React, { useState, useEffect } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function DecideApprovalPage({
  params,
}: {
  params: Promise<{ companyId: string; approvalId: string }>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [companyId, setCompanyId] = useState("");
  const [approvalId, setApprovalId] = useState("");
  const [decision] = useState(searchParams.get("decision") ?? "approved");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => {
      setCompanyId(p.companyId);
      setApprovalId(p.approvalId);
    });
  }, [params]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !approvalId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        apiPath(`/api/axarium/companies/${companyId}/approvals/${approvalId}`),
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, note: note.trim() || undefined }),
        },
      );
      const data = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Failed to record decision");
        return;
      }
      router.push(`/axarium/${companyId}/approvals`);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const isApprove = decision === "approved";

  return (
    <div style={{ padding: "2rem", maxWidth: 520, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <Link
          href={companyId ? `/axarium/${companyId}/approvals` : "/axarium"}
          style={{ color: "#6b7280", fontSize: "0.85rem", textDecoration: "none" }}
        >
          ← Approvals
        </Link>
        <h1
          style={{
            fontSize: "1.25rem",
            fontWeight: 700,
            margin: "0.75rem 0 0",
            color: isApprove ? "#15803d" : "#b91c1c",
          }}
        >
          {isApprove ? "Approve" : "Reject"} request
        </h1>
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
          <label
            style={{
              display: "block",
              fontSize: "0.875rem",
              fontWeight: 500,
              marginBottom: "0.375rem",
              color: "#374151",
            }}
          >
            Decision note{" "}
            <span style={{ color: "#9ca3af", fontWeight: 400 }}>(optional)</span>
          </label>
          <textarea
            style={{
              width: "100%",
              padding: "0.5rem 0.75rem",
              border: "1px solid #d1d5db",
              borderRadius: 6,
              fontSize: "0.9rem",
              outline: "none",
              boxSizing: "border-box",
              resize: "vertical",
              minHeight: 80,
            }}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            placeholder="Reason for this decision…"
          />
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

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              background: saving
                ? "#6b7280"
                : isApprove
                  ? "#15803d"
                  : "#dc2626",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "0.625rem 1.25rem",
              fontSize: "0.9rem",
              fontWeight: 500,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Saving…" : isApprove ? "Confirm approve" : "Confirm reject"}
          </button>
          <Link
            href={companyId ? `/axarium/${companyId}/approvals` : "/axarium"}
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
    </div>
  );
}
