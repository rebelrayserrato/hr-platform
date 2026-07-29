"use client";

// Pause / Resume / Terminate controls for the agent header. Each PATCHes the
// agent status (the service enforces valid transitions) then refreshes the
// server component so the new status renders.
import React, { useState } from "react";

import { apiPath } from "@/lib/basePath";
import { useRouter } from "next/navigation";

export function AgentStatusActions({
  companyId,
  agentId,
  status,
}: {
  companyId: string;
  agentId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "terminated") {
    return <span style={{ fontSize: "0.78rem", color: "#9ca3af" }}>Terminated</span>;
  }

  async function patch(next: string) {
    if (busy) return;
    if (next === "terminated" && !confirm("Terminate this agent? This cannot be undone.")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(apiPath(`/api/axarium/companies/${companyId}/agents/${agentId}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(d.error?.message ?? "Action failed");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  const canPause = status === "active" || status === "idle";
  const canResume = ["paused", "budget_paused", "error", "draft"].includes(status);

  const btn: React.CSSProperties = {
    padding: "0.35rem 0.75rem",
    borderRadius: 6,
    fontSize: "0.8rem",
    fontWeight: 500,
    cursor: busy ? "not-allowed" : "pointer",
    border: "1px solid #d1d5db",
    background: "#fff",
    color: "#374151",
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
      {canPause && (
        <button style={btn} disabled={busy} onClick={() => patch("paused")}>Pause</button>
      )}
      {canResume && (
        <button style={{ ...btn, borderColor: "#16a34a", color: "#15803d" }} disabled={busy} onClick={() => patch("active")}>
          {status === "draft" ? "Activate" : "Resume"}
        </button>
      )}
      <button style={{ ...btn, borderColor: "#fca5a5", color: "#b91c1c" }} disabled={busy} onClick={() => patch("terminated")}>
        Terminate
      </button>
      {error && <span style={{ fontSize: "0.75rem", color: "#dc2626" }}>{error}</span>}
    </div>
  );
}
