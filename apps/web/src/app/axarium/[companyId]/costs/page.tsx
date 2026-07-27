// Costs — agent spending and budget utilization.
import React from "react";
import { DollarSign, TrendingUp } from "lucide-react";
import Link from "next/link";

import { prisma } from "@hr/db";

import { listCostEvents, getCompanySpend } from "@/lib/axarium/costs";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

function periodStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function BudgetBar({ spent, budget }: { spent: number; budget: number | null }) {
  if (!budget) return <span style={{ color: "#9ca3af", fontSize: "0.75rem" }}>No limit</span>;
  const pct = Math.min(100, (spent / budget) * 100);
  const color = pct >= 100 ? "#dc2626" : pct >= 80 ? "#ca8a04" : "#16a34a";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
      <div style={{ flex: 1, height: 6, background: "#f3f4f6", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 3 }} />
      </div>
      <span style={{ fontSize: "0.75rem", color: "#6b7280", flexShrink: 0 }}>{pct.toFixed(0)}%</span>
    </div>
  );
}

export default async function CostsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;
  const start = periodStart();

  const [agents, recentCosts, totalSpend] = await Promise.all([
    listAgents(prisma, companyId),
    listCostEvents(prisma, companyId, { since: start, limit: 50 }),
    getCompanySpend(prisma, companyId, start),
  ]);

  // Compute per-agent spend this period.
  const agentSpendMap = new Map<string, number>();
  for (const ev of recentCosts) {
    if (ev.agentId) {
      agentSpendMap.set(ev.agentId, (agentSpendMap.get(ev.agentId) ?? 0) + Number(ev.amount));
    }
  }

  const agentsWithSpend = agents.map((a) => ({
    ...a,
    spent: agentSpendMap.get(a.id) ?? 0,
  }));
  agentsWithSpend.sort((a, b) => b.spent - a.spent);

  const totalBudget = agents.reduce(
    (sum, a) => sum + (a.monthlyBudget ? Number(a.monthlyBudget) : 0),
    0,
  );

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Costs</h1>
        <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
          Current month: {start.toLocaleString("default", { month: "long", year: "numeric" })}
        </p>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.25rem 1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#6b7280", fontSize: "0.8rem", marginBottom: "0.5rem" }}>
            <DollarSign size={14} /> Total spend
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "#111827" }}>${totalSpend.toFixed(2)}</div>
        </div>
        {totalBudget > 0 && (
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.25rem 1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#6b7280", fontSize: "0.8rem", marginBottom: "0.5rem" }}>
              <TrendingUp size={14} /> Budget utilization
            </div>
            <div style={{ fontSize: "1.75rem", fontWeight: 700, color: totalSpend / totalBudget >= 1 ? "#dc2626" : totalSpend / totalBudget >= 0.8 ? "#ca8a04" : "#111827" }}>
              {((totalSpend / totalBudget) * 100).toFixed(0)}%
            </div>
            <div style={{ color: "#9ca3af", fontSize: "0.75rem", marginTop: "0.25rem" }}>
              ${totalSpend.toFixed(2)} / ${totalBudget.toFixed(2)}
            </div>
          </div>
        )}
      </div>

      {/* Per-agent table */}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden", marginBottom: "2rem" }}>
        <div style={{ padding: "0.875rem 1.25rem", borderBottom: "1px solid #e5e7eb", fontWeight: 600, fontSize: "0.875rem" }}>
          Spend by agent
        </div>
        {agentsWithSpend.length === 0 ? (
          <div style={{ padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>No agents.</div>
        ) : (
          agentsWithSpend.map((agent, i) => (
            <div
              key={agent.id}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 100px 140px 80px",
                gap: "1rem",
                alignItems: "center",
                padding: "0.75rem 1.25rem",
                borderBottom: i < agentsWithSpend.length - 1 ? "1px solid #f3f4f6" : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.8rem", flexShrink: 0 }}>
                  {agent.name[0]?.toUpperCase()}
                </div>
                <div style={{ minWidth: 0 }}>
                  <Link href={`/axarium/${companyId}/agents/${agent.id}`} style={{ fontWeight: 500, fontSize: "0.875rem", color: "#111827", textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                    {agent.name}
                  </Link>
                  {agent.title && <div style={{ color: "#9ca3af", fontSize: "0.75rem" }}>{agent.title}</div>}
                </div>
              </div>
              <div style={{ fontWeight: 600, fontSize: "0.875rem", color: agent.spent > 0 ? "#111827" : "#9ca3af" }}>
                ${agent.spent.toFixed(2)}
              </div>
              <BudgetBar spent={agent.spent} budget={agent.monthlyBudget ? Number(agent.monthlyBudget) : null} />
              <div style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                {agent.monthlyBudget ? `$${Number(agent.monthlyBudget).toFixed(0)} / mo` : "—"}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Recent cost events */}
      {recentCosts.length > 0 && (
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: "0.875rem 1.25rem", borderBottom: "1px solid #e5e7eb", fontWeight: 600, fontSize: "0.875rem" }}>
            Recent cost events
          </div>
          {recentCosts.slice(0, 20).map((ev, i) => {
            const agent = ev.agentId ? agents.find((a) => a.id === ev.agentId) : null;
            return (
              <div
                key={ev.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 80px 80px 140px",
                  gap: "1rem",
                  alignItems: "center",
                  padding: "0.625rem 1.25rem",
                  borderBottom: i < Math.min(recentCosts.length, 20) - 1 ? "1px solid #f3f4f6" : "none",
                  fontSize: "0.8rem",
                }}
              >
                <div style={{ color: "#374151" }}>
                  {agent ? (
                    <Link href={`/axarium/${companyId}/agents/${agent.id}`} style={{ color: "#2563eb", textDecoration: "none" }}>
                      {agent.name}
                    </Link>
                  ) : <span style={{ color: "#9ca3af" }}>—</span>}
                  {ev.kind && <span style={{ color: "#9ca3af", marginLeft: "0.5rem" }}>{ev.kind}</span>}
                </div>
                <div style={{ fontWeight: 500 }}>${Number(ev.amount).toFixed(4)}</div>
                <div style={{ color: "#6b7280" }}>{ev.currency}</div>
                <div style={{ color: "#9ca3af" }}>{new Date(ev.createdAt).toLocaleString()}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
