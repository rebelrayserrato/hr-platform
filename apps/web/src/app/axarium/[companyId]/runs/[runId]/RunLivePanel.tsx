"use client";
// Polls the run events API while a run is active and appends new events live.
import React, { useCallback, useEffect, useRef, useState } from "react";

import { apiPath } from "@/lib/basePath";

interface RunEvent {
  id: string;
  seq: number;
  type: string;
  payload: unknown;
  createdAt: string;
}

const eventTypeLabel: Record<string, string> = {
  started:     "▶ Started",
  message:     "💬 Message",
  tool_call:   "🔧 Tool call",
  tool_result: "✅ Tool result",
  tool_error:  "❌ Tool error",
  usage:       "📊 Usage",
  artifact:    "📎 Artifact",
  completed:   "✔ Completed",
  failed:      "✖ Failed",
  cancelled:   "⊘ Cancelled",
};

const TERMINAL = new Set(["succeeded", "failed", "cancelled"]);
const POLL_MS = 2500;

export default function RunLivePanel({
  companyId,
  runId,
  initialEvents,
  initialStatus,
}: {
  companyId: string;
  runId: string;
  initialEvents: RunEvent[];
  initialStatus: string;
}) {
  const [events, setEvents] = useState<RunEvent[]>(initialEvents);
  const [status, setStatus] = useState(initialStatus);
  const [error, setError] = useState<string | null>(null);
  const lastSeqRef = useRef<number>(initialEvents.at(-1)?.seq ?? -1);
  const bottomRef = useRef<HTMLDivElement>(null);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(
        apiPath(`/api/axarium/companies/${companyId}/runs/${runId}/events?afterSeq=${lastSeqRef.current}`),
      );
      if (!res.ok) return;
      const data = await res.json() as {
        events: RunEvent[];
        runStatus: string | null;
        error: string | null;
      };
      if (data.events.length > 0) {
        setEvents((prev) => [...prev, ...data.events]);
        const last = data.events.at(-1);
        if (last != null) lastSeqRef.current = last.seq;
      }
      if (data.runStatus) setStatus(data.runStatus);
      if (data.error) setError(data.error);
    } catch {
      // ignore transient network errors
    }
  }, [companyId, runId]);

  useEffect(() => {
    if (TERMINAL.has(status)) return;
    const id = setInterval(() => {
      void poll();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [status, poll]);

  // Auto-scroll to bottom on new events
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events.length]);

  const isLive = !TERMINAL.has(status);

  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
      <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontWeight: 600, fontSize: "0.875rem" }}>Event log ({events.length})</span>
        {isLive && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontSize: "0.72rem", color: "#16a34a" }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a", display: "inline-block", animation: "pulse 1.5s infinite" }} />
            Live
          </span>
        )}
      </div>
      {events.length === 0 ? (
        <div style={{ padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>
          {isLive ? "Waiting for events…" : "No events recorded."}
        </div>
      ) : (
        <div style={{ fontFamily: "monospace", fontSize: "0.78rem", maxHeight: 480, overflowY: "auto" }}>
          {events.map((ev, i) => (
            <div
              key={ev.id}
              style={{
                display: "flex",
                gap: "0.75rem",
                padding: "0.5rem 1rem",
                borderBottom: i < events.length - 1 ? "1px solid #f3f4f6" : "none",
                alignItems: "flex-start",
              }}
            >
              <span style={{ color: "#9ca3af", width: 24, flexShrink: 0 }}>{ev.seq}</span>
              <span style={{ color: "#374151", width: 120, flexShrink: 0 }}>
                {eventTypeLabel[ev.type] ?? ev.type}
              </span>
              {ev.payload != null && (
                <span style={{ color: "#6b7280", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {JSON.stringify(ev.payload).slice(0, 120)}
                </span>
              )}
              <span style={{ color: "#9ca3af", flexShrink: 0, fontSize: "0.72rem" }}>
                {new Date(ev.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}
      {error && (
        <div style={{ margin: "1rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 6, padding: "0.75rem" }}>
          <div style={{ fontWeight: 600, fontSize: "0.8rem", color: "#b91c1c", marginBottom: "0.25rem" }}>Error</div>
          <pre style={{ margin: 0, fontSize: "0.78rem", color: "#374151", whiteSpace: "pre-wrap" }}>{error}</pre>
        </div>
      )}
    </div>
  );
}
