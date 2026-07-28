// Routines — scheduled recurring operations.
import React from "react";
import Link from "next/link";
import { Clock, ToggleLeft, ToggleRight } from "lucide-react";

import { prisma } from "@hr/db";

import { listRoutines } from "@/lib/axarium/routines";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

export default async function RoutinesPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const [routines, agents] = await Promise.all([
    listRoutines(prisma, companyId),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Routines</h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            Scheduled recurring operations — {routines.length} routine{routines.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href={`/axarium/${companyId}/routines/new`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
            padding: "0.5rem 1rem",
            background: "#111827",
            color: "#fff",
            borderRadius: 6,
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "0.85rem",
          }}
        >
          <Clock size={13} /> New routine
        </Link>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {routines.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center" }}>
            <Clock size={32} color="#d1d5db" style={{ margin: "0 auto 1rem" }} />
            <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>
              No routines yet. Routines wake agents on a schedule to perform recurring work.
            </p>
          </div>
        ) : (
          routines.map((routine, i) => {
            const owner = routine.ownerAgentId ? agentMap.get(routine.ownerAgentId) : null;
            return (
              <div
                key={routine.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "0.875rem 1.25rem",
                  borderBottom: i < routines.length - 1 ? "1px solid #f3f4f6" : "none",
                }}
              >
                <div style={{ flexShrink: 0 }}>
                  {routine.enabled
                    ? <ToggleRight size={18} color="#16a34a" />
                    : <ToggleLeft size={18} color="#9ca3af" />}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: "0.875rem", color: "#111827" }}>{routine.name}</div>
                  {routine.description && (
                    <div style={{ color: "#6b7280", fontSize: "0.78rem", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {routine.description}
                    </div>
                  )}
                </div>

                {routine.schedule && (
                  <code style={{ fontSize: "0.75rem", color: "#6b7280", background: "#f3f4f6", padding: "0.2rem 0.5rem", borderRadius: 4, flexShrink: 0 }}>
                    {routine.schedule}
                  </code>
                )}

                {owner && (
                  <Link
                    href={`/axarium/${companyId}/agents/${owner.id}`}
                    style={{ fontSize: "0.78rem", color: "#6b7280", textDecoration: "none", flexShrink: 0 }}
                  >
                    {owner.name}
                  </Link>
                )}

                {routine.lastRunAt && (
                  <span style={{ fontSize: "0.72rem", color: "#9ca3af", flexShrink: 0 }}>
                    Last run {new Date(routine.lastRunAt).toLocaleDateString()}
                  </span>
                )}

                <span
                  style={{
                    padding: "0.2rem 0.625rem",
                    borderRadius: 999,
                    fontSize: "0.72rem",
                    fontWeight: 500,
                    flexShrink: 0,
                    background: routine.enabled ? "#f0fdf4" : "#f9fafb",
                    color: routine.enabled ? "#15803d" : "#6b7280",
                  }}
                >
                  {routine.enabled ? "Enabled" : "Disabled"}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
