// Run detail — shows run metadata and its ordered event log.
import React from "react";
import Link from "next/link";
import { Circle, Clock, ArrowLeft } from "lucide-react";

import { prisma } from "@hr/db";

import { getRun } from "@/lib/axarium/runs";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

const DEFAULT_SC = { label: "Unknown", bg: "#f3f4f6", text: "#4b5563", dot: "#9ca3af" };
const statusConfig: Partial<Record<string, { label: string; bg: string; text: string; dot: string }>> = {
  queued:    { label: "Queued",    bg: "#f3f4f6", text: "#4b5563", dot: "#9ca3af" },
  running:   { label: "Running",   bg: "#eff6ff", text: "#1d4ed8", dot: "#2563eb" },
  succeeded: { label: "Succeeded", bg: "#f0fdf4", text: "#15803d", dot: "#16a34a" },
  failed:    { label: "Failed",    bg: "#fef2f2", text: "#b91c1c", dot: "#dc2626" },
  cancelled: { label: "Cancelled", bg: "#f9fafb", text: "#6b7280", dot: "#9ca3af" },
};

const eventTypeLabel: Record<string, string> = {
  started:   "▶ Started",
  message:   "💬 Message",
  tool_call: "🔧 Tool call",
  tool_result: "✅ Tool result",
  tool_error: "❌ Tool error",
  usage:     "📊 Usage",
  artifact:  "📎 Artifact",
  completed: "✔ Completed",
  failed:    "✖ Failed",
  cancelled: "⊘ Cancelled",
};

function elapsed(start: Date | null, end: Date | null): string | null {
  if (!start) return null;
  const ms = (end ?? new Date()).getTime() - start.getTime();
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ companyId: string; runId: string }>;
}) {
  const { companyId, runId } = await params;

  let run;
  try {
    run = await getRun(prisma, companyId, runId);
  } catch {
    return (
      <div style={{ padding: "2rem" }}>
        <p style={{ color: "#dc2626" }}>Run not found.</p>
        <Link href={`/axarium/${companyId}/runs`} style={{ color: "#2563eb", fontSize: "0.875rem" }}>
          ← Back to runs
        </Link>
      </div>
    );
  }

  const agents = await listAgents(prisma, companyId);
  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const agent = run.agentId ? agentMap.get(run.agentId) : null;
  const sc = statusConfig[run.status] ?? DEFAULT_SC;
  const dur = elapsed(run.startedAt, run.finishedAt);

  return (
    <div style={{ padding: "2rem", maxWidth: 860, margin: "0 auto" }}>
      {/* Breadcrumb */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem", color: "#6b7280", fontSize: "0.85rem" }}>
        <Link href={`/axarium/${companyId}/runs`} style={{ color: "#6b7280", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.25rem" }}>
          <ArrowLeft size={14} /> Runs
        </Link>
        <span>›</span>
        <span style={{ fontFamily: "monospace" }}>{run.id.slice(0, 12)}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 220px", gap: "1.5rem" }}>
        {/* Main — event log */}
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.5rem" }}>
            <span style={{ background: sc.bg, color: sc.text, display: "inline-flex", alignItems: "center", gap: "0.375rem", padding: "0.3rem 0.75rem", borderRadius: 999, fontSize: "0.8rem", fontWeight: 600 }}>
              <Circle size={7} fill={sc.dot} color={sc.dot} /> {sc.label}
            </span>
            {agent && (
              <Link href={`/axarium/${companyId}/agents/${agent.id}`} style={{ fontWeight: 600, fontSize: "0.95rem", color: "#111827", textDecoration: "none" }}>
                {agent.name}
              </Link>
            )}
          </div>

          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
            <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid #e5e7eb", fontWeight: 600, fontSize: "0.875rem" }}>
              Event log ({run.events.length})
            </div>
            {run.events.length === 0 ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>
                No events recorded yet.
              </div>
            ) : (
              <div style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>
                {run.events.map((ev, i) => (
                  <div
                    key={ev.id}
                    style={{
                      display: "flex",
                      gap: "0.75rem",
                      padding: "0.5rem 1rem",
                      borderBottom: i < run.events.length - 1 ? "1px solid #f3f4f6" : "none",
                      alignItems: "flex-start",
                    }}
                  >
                    <span style={{ color: "#9ca3af", width: 24, flexShrink: 0 }}>{ev.seq}</span>
                    <span style={{ color: "#374151", width: 120, flexShrink: 0 }}>
                      {eventTypeLabel[ev.type] ?? ev.type}
                    </span>
                    {ev.payload && (
                      <span style={{ color: "#6b7280", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {JSON.stringify(ev.payload).slice(0, 120)}
                      </span>
                    )}
                    <span style={{ color: "#9ca3af", flexShrink: 0, fontSize: "0.72rem" }}>
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {run.error && (
            <div style={{ marginTop: "1rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "1rem" }}>
              <div style={{ fontWeight: 600, fontSize: "0.875rem", color: "#b91c1c", marginBottom: "0.25rem" }}>Error</div>
              <pre style={{ margin: 0, fontSize: "0.8rem", color: "#374151", overflow: "auto", whiteSpace: "pre-wrap" }}>
                {run.error}
              </pre>
            </div>
          )}
        </div>

        {/* Sidebar metadata */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem" }}>
            <MetaRow label="Status">
              <span style={{ background: sc.bg, color: sc.text, padding: "0.1rem 0.5rem", borderRadius: 999, fontSize: "0.75rem", fontWeight: 500 }}>
                {sc.label}
              </span>
            </MetaRow>
            {agent && (
              <MetaRow label="Agent">
                <Link href={`/axarium/${companyId}/agents/${agent.id}`} style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.8rem" }}>
                  {agent.name}
                </Link>
              </MetaRow>
            )}
            {run.trigger && <MetaRow label="Trigger"><span style={{ fontSize: "0.8rem" }}>{run.trigger}</span></MetaRow>}
            {run.issueId && (
              <MetaRow label="Task">
                <Link href={`/axarium/${companyId}/tasks/${run.issueId}`} style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.8rem", fontFamily: "monospace" }}>
                  {run.issueId.slice(0, 12)}
                </Link>
              </MetaRow>
            )}
            {dur && (
              <MetaRow label="Duration">
                <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8rem", color: "#374151" }}>
                  <Clock size={11} /> {dur}
                </span>
              </MetaRow>
            )}
            {run.startedAt && <MetaRow label="Started"><span style={{ fontSize: "0.75rem", color: "#6b7280" }}>{new Date(run.startedAt).toLocaleString()}</span></MetaRow>}
            {run.finishedAt && <MetaRow label="Finished"><span style={{ fontSize: "0.75rem", color: "#6b7280" }}>{new Date(run.finishedAt).toLocaleString()}</span></MetaRow>}
            <MetaRow label="Created"><span style={{ fontSize: "0.75rem", color: "#6b7280" }}>{new Date(run.createdAt).toLocaleString()}</span></MetaRow>
            <MetaRow label="ID">
              <span style={{ fontFamily: "monospace", fontSize: "0.72rem", color: "#9ca3af" }}>{run.id.slice(0, 16)}</span>
            </MetaRow>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.375rem 0", borderBottom: "1px solid #f3f4f6" }}>
      <span style={{ fontSize: "0.75rem", color: "#9ca3af", fontWeight: 500 }}>{label}</span>
      {children}
    </div>
  );
}
