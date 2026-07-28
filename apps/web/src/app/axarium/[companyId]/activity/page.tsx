// Activity — chronological audit trail of company events.
import React from "react";
import Link from "next/link";

import { prisma } from "@hr/db";

import { listActivity } from "@/lib/axarium/activity";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

const verbLabel: Record<string, string> = {
  agent_created: "hired agent",
  agent_updated: "updated agent",
  agent_status_changed: "changed agent status",
  issue_created: "created task",
  issue_updated: "updated task",
  issue_status_changed: "changed task status",
  issue_assigned: "assigned task",
  comment_created: "commented",
  run_started: "started run",
  run_completed: "completed run",
  run_failed: "run failed",
  run_cancelled: "cancelled run",
  approval_requested: "requested approval",
  approval_decided: "decided approval",
  cost_recorded: "recorded cost",
  company_updated: "updated company",
};

function actorLabel(actorType: string, actorId: string | null, agentMap: Map<string, { name: string }>) {
  if (actorType === "system") return "System";
  if (actorType === "user") return actorId ? `User ${actorId.slice(0, 8)}` : "User";
  if (actorType === "agent" && actorId) {
    const a = agentMap.get(actorId);
    return a ? a.name : `Agent ${actorId.slice(0, 8)}`;
  }
  return actorType;
}

export default async function ActivityPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const [events, agents] = await Promise.all([
    listActivity(prisma, companyId, { limit: 100 }),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 860, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>
          Activity
        </h1>
        <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
          Chronological audit trail — last 100 events
        </p>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {events.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "#9ca3af" }}>
            No activity yet. Events appear here as agents and tasks are created and updated.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {events.map((ev, i) => (
              <div
                key={ev.id}
                style={{
                  display: "flex",
                  gap: "1rem",
                  padding: "0.75rem 1.25rem",
                  borderBottom: i < events.length - 1 ? "1px solid #f3f4f6" : "none",
                  alignItems: "flex-start",
                }}
              >
                {/* Actor badge */}
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    background: ev.actorType === "agent" ? "#dbeafe" : ev.actorType === "user" ? "#f0fdf4" : "#f3f4f6",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    color: ev.actorType === "agent" ? "#1d4ed8" : ev.actorType === "user" ? "#15803d" : "#6b7280",
                  }}
                >
                  {ev.actorType === "agent" ? "A" : ev.actorType === "user" ? "U" : "S"}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "0.875rem", color: "#111827", lineHeight: 1.4 }}>
                    <span style={{ fontWeight: 600 }}>
                      {actorLabel(ev.actorType, ev.actorId, agentMap)}
                    </span>
                    {" "}
                    <span style={{ color: "#4b5563" }}>
                      {verbLabel[ev.verb] ?? ev.verb}
                    </span>
                    {ev.objectType && ev.objectId && (
                      <>
                        {" "}
                        <span style={{ color: "#6b7280", fontFamily: "monospace", fontSize: "0.78rem" }}>
                          {ev.objectType}/{ev.objectId.slice(0, 8)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <time
                  dateTime={ev.createdAt.toISOString()}
                  style={{ color: "#9ca3af", fontSize: "0.75rem", flexShrink: 0, whiteSpace: "nowrap" }}
                >
                  {new Date(ev.createdAt).toLocaleString()}
                </time>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: "1rem", textAlign: "right" }}>
        <Link href={`/axarium/${companyId}`} style={{ color: "#6b7280", fontSize: "0.8rem", textDecoration: "none" }}>
          ← Dashboard
        </Link>
      </div>
    </div>
  );
}
