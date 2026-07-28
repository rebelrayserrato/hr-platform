// Goals — mission → project → agent → task hierarchy.
import React from "react";
import Link from "next/link";
import { Target, ChevronRight } from "lucide-react";

import { prisma } from "@hr/db";

import { listGoals } from "@/lib/axarium/goals";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

const statusColors: Partial<Record<string, { bg: string; text: string }>> = {
  active:    { bg: "#f0fdf4", text: "#15803d" },
  completed: { bg: "#eff6ff", text: "#1d4ed8" },
  archived:  { bg: "#f9fafb", text: "#6b7280" },
  paused:    { bg: "#fef9c3", text: "#92400e" },
};
const DEFAULT_SC = { bg: "#f3f4f6", text: "#4b5563" };

export default async function GoalsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const [goals, agents] = await Promise.all([
    listGoals(prisma, companyId),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Goals</h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            Mission and goal hierarchy — {goals.length} goal{goals.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href={`/axarium/${companyId}/goals/new`}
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
          <Target size={13} /> New goal
        </Link>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {goals.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center" }}>
            <Target size={32} color="#d1d5db" style={{ margin: "0 auto 1rem" }} />
            <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>
              No goals yet. Goals connect the company mission to individual tasks.
            </p>
          </div>
        ) : (
          goals.map((goal, i) => {
            const sc = statusColors[goal.status] ?? DEFAULT_SC;
            const owner = goal.ownerAgentId ? agentMap.get(goal.ownerAgentId) : null;
            const childCount = goal.children.length;
            const progress =
              goal.targetValue && goal.targetValue > 0
                ? Math.min(
                    100,
                    Math.round(((goal.currentValue ?? 0) / goal.targetValue) * 100),
                  )
                : null;

            return (
              <div
                key={goal.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "0.875rem 1.25rem",
                  borderBottom: i < goals.length - 1 ? "1px solid #f3f4f6" : "none",
                  ...(goal.parentGoalId ? { paddingLeft: "2.5rem" } : {}),
                }}
              >
                {goal.parentGoalId && (
                  <ChevronRight size={12} color="#9ca3af" style={{ flexShrink: 0, marginLeft: -8 }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: "0.875rem", color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {goal.title}
                  </div>
                  {owner && (
                    <div style={{ color: "#6b7280", fontSize: "0.75rem", marginTop: 2 }}>
                      Owner: {owner.name}
                    </div>
                  )}
                </div>

                {progress !== null && (
                  <div style={{ width: 80, flexShrink: 0 }}>
                    <div style={{ height: 4, background: "#e5e7eb", borderRadius: 2, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${progress}%`, background: "#16a34a", borderRadius: 2 }} />
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "#6b7280", textAlign: "right", marginTop: 2 }}>{progress}%</div>
                  </div>
                )}

                {childCount > 0 && (
                  <span style={{ fontSize: "0.75rem", color: "#9ca3af" }}>{childCount} sub-goal{childCount !== 1 ? "s" : ""}</span>
                )}

                {goal.dueAt && (
                  <span style={{ fontSize: "0.75rem", color: "#9ca3af", flexShrink: 0 }}>
                    Due {new Date(goal.dueAt).toLocaleDateString()}
                  </span>
                )}

                <span
                  style={{
                    background: sc.bg,
                    color: sc.text,
                    padding: "0.2rem 0.625rem",
                    borderRadius: 999,
                    fontSize: "0.72rem",
                    fontWeight: 500,
                    flexShrink: 0,
                  }}
                >
                  {goal.status}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
