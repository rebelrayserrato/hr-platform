"use client";

import React, { useState } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";

export function TriggerRunButton({
  companyId,
  agentId,
}: {
  companyId: string;
  agentId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function trigger() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}/runs`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, trigger: "manual" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error ?? "Failed to trigger run");
        return;
      }
      const run = await res.json() as { id: string };
      router.push(`/axarium/${companyId}/runs/${run.id}`);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        onClick={trigger}
        disabled={loading}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.375rem",
          padding: "0.5rem 1rem",
          background: loading ? "#f3f4f6" : "#111827",
          color: loading ? "#9ca3af" : "#fff",
          border: "none",
          borderRadius: 6,
          fontWeight: 600,
          fontSize: "0.85rem",
          cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        <Play size={13} fill={loading ? "#9ca3af" : "#fff"} />
        {loading ? "Starting…" : "Trigger run"}
      </button>
      {error && (
        <p style={{ marginTop: "0.375rem", fontSize: "0.78rem", color: "#dc2626" }}>{error}</p>
      )}
    </div>
  );
}
