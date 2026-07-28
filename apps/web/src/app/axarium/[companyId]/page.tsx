// Axarium company dashboard — summary metrics, recent activity.
import React from "react";
import Link from "next/link";
import { Users, CheckSquare, Play, AlertTriangle, DollarSign, Clock, ChevronRight } from "lucide-react";

import { prisma } from "@hr/db";

import { currentPeriodStart } from "@/lib/axarium/period";

export const dynamic = "force-dynamic";

function MetricCard({
  label,
  value,
  sub,
  icon,
  href,
  accent,
}: {
  label: string;
  value: number | string;
  sub?: string;
  icon: React.ReactNode;
  href: string;
  accent?: "warn" | "danger";
}) {
  const valueColor = accent === "danger" ? "#dc2626" : accent === "warn" ? "#ca8a04" : "#111827";
  return (
    <Link href={href} style={{ textDecoration: "none" }}>
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.25rem 1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
        <div style={{ width: 40, height: 40, borderRadius: 8, background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {icon}
        </div>
        <div>
          <div style={{ fontSize: "1.5rem", fontWeight: 700, color: valueColor, lineHeight: 1 }}>{value}</div>
          <div style={{ color: "#6b7280", fontSize: "0.8rem", marginTop: "0.25rem" }}>{label}</div>
          {sub && <div style={{ color: "#9ca3af", fontSize: "0.72rem", marginTop: "0.125rem" }}>{sub}</div>}
        </div>
      </div>
    </Link>
  );
}

export default async function DashboardPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  const periodStart = currentPeriodStart();

  const [
    activeAgentCount,
    budgetPausedCount,
    openTaskCount,
    inProgressTaskCount,
    runningRunCount,
    pendingApprovalCount,
    spendAgg,
    budgetAgg,
    recentIssues,
    recentActivity,
  ] = await Promise.all([
    prisma.axAgent.count({ where: { companyId, status: "active" } }),
    prisma.axAgent.count({ where: { companyId, status: "budget_paused" } }),
    prisma.axIssue.count({ where: { companyId, status: { notIn: ["done", "cancelled"] } } }),
    prisma.axIssue.count({ where: { companyId, status: "in_progress" } }),
    prisma.axRun.count({ where: { companyId, status: "running" } }),
    prisma.axApproval.count({ where: { companyId, status: "pending" } }),
    prisma.axCostEvent.aggregate({
      where: { companyId, createdAt: { gte: periodStart } },
      _sum: { amount: true },
    }),
    prisma.axAgent.aggregate({
      where: { companyId, monthlyBudget: { not: null } },
      _sum: { monthlyBudget: true },
    }),
    prisma.axIssue.findMany({
      where: { companyId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, identifier: true, title: true, status: true },
    }),
    prisma.axActivityEvent.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, actorType: true, actorId: true, verb: true, objectType: true, objectId: true, createdAt: true },
    }),
  ]);

  const totalSpend = Number(spendAgg._sum.amount ?? 0);
  const totalBudget = Number(budgetAgg._sum.monthlyBudget ?? 0);
  const utilizationPct = totalBudget > 0 ? Math.round((totalSpend / totalBudget) * 100) : null;
  const budgetAccent = utilizationPct != null && utilizationPct >= 100 ? "danger" : utilizationPct != null && utilizationPct >= 80 ? "warn" : undefined;

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Dashboard</h1>
        <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
          {new Date().toLocaleString("default", { month: "long", year: "numeric" })}
        </p>
      </div>

      {/* Metrics row 1 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1rem" }}>
        <MetricCard label="Active agents" value={activeAgentCount} icon={<Users size={20} color="#6b7280" />} href={`/axarium/${companyId}/agents`} />
        <MetricCard label="Running now" value={runningRunCount} icon={<Play size={20} color="#16a34a" />} href={`/axarium/${companyId}/runs`} accent={runningRunCount > 0 ? undefined : undefined} />
        <MetricCard label="Pending approvals" value={pendingApprovalCount} icon={<AlertTriangle size={20} color={pendingApprovalCount > 0 ? "#ca8a04" : "#6b7280"} />} href={`/axarium/${companyId}/approvals`} accent={pendingApprovalCount > 0 ? "warn" : undefined} />
        {budgetPausedCount > 0 && (
          <MetricCard label="Budget paused" value={budgetPausedCount} icon={<AlertTriangle size={20} color="#dc2626" />} href={`/axarium/${companyId}/agents`} accent="danger" />
        )}
      </div>

      {/* Metrics row 2 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        <MetricCard label="Open tasks" value={openTaskCount} icon={<CheckSquare size={20} color="#6b7280" />} href={`/axarium/${companyId}/tasks`} />
        <MetricCard label="In progress" value={inProgressTaskCount} icon={<Clock size={20} color="#6b7280" />} href={`/axarium/${companyId}/tasks`} />
        <MetricCard
          label="Period spend"
          value={`$${totalSpend.toFixed(2)}`}
          sub={totalBudget > 0 ? `of $${totalBudget.toFixed(0)} budget` : undefined}
          icon={<DollarSign size={20} color="#6b7280" />}
          href={`/axarium/${companyId}/costs`}
        />
        {utilizationPct != null && (
          <MetricCard
            label="Budget utilization"
            value={`${utilizationPct}%`}
            icon={<DollarSign size={20} color={budgetAccent === "danger" ? "#dc2626" : budgetAccent === "warn" ? "#ca8a04" : "#6b7280"} />}
            href={`/axarium/${companyId}/costs`}
            accent={budgetAccent}
          />
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
        {/* Recent tasks */}
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: "0.875rem 1.25rem", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 600 }}>Recent tasks</h2>
            <Link href={`/axarium/${companyId}/tasks`} style={{ color: "#6b7280", fontSize: "0.75rem", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.2rem" }}>
              All <ChevronRight size={12} />
            </Link>
          </div>
          {recentIssues.length === 0 ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>No tasks yet.</div>
          ) : (
            recentIssues.map((issue) => (
              <Link key={issue.id} href={`/axarium/${companyId}/tasks/${issue.id}`} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.625rem 1.25rem", borderBottom: "1px solid #f3f4f6", textDecoration: "none", color: "#111827" }}>
                <span style={{ fontFamily: "monospace", fontSize: "0.72rem", color: "#9ca3af", flexShrink: 0 }}>{issue.identifier}</span>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.825rem" }}>{issue.title}</span>
                <StatusBadge status={issue.status} />
              </Link>
            ))
          )}
        </div>

        {/* Recent activity */}
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: "0.875rem 1.25rem", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 600 }}>Activity</h2>
            <Link href={`/axarium/${companyId}/activity`} style={{ color: "#6b7280", fontSize: "0.75rem", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.2rem" }}>
              All <ChevronRight size={12} />
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "0.875rem" }}>No activity yet.</div>
          ) : (
            recentActivity.map((ev) => (
              <div key={ev.id} style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", padding: "0.625rem 1.25rem", borderBottom: "1px solid #f3f4f6" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "0.8rem", color: "#374151", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <span style={{ fontWeight: 500 }}>{ev.actorType}</span>
                    {" · "}
                    <span>{ev.verb}</span>
                    {" "}
                    <span style={{ color: "#9ca3af" }}>{ev.objectType}</span>
                  </div>
                  <div style={{ fontSize: "0.72rem", color: "#9ca3af", marginTop: 2 }}>
                    {new Date(ev.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    backlog: { bg: "#f3f4f6", text: "#4b5563" },
    todo: { bg: "#eff6ff", text: "#1d4ed8" },
    in_progress: { bg: "#f0fdf4", text: "#15803d" },
    in_review: { bg: "#fef9c3", text: "#92400e" },
    done: { bg: "#f0fdf4", text: "#166534" },
    blocked: { bg: "#fef2f2", text: "#b91c1c" },
    cancelled: { bg: "#f9fafb", text: "#6b7280" },
  };
  const c = colors[status] ?? { bg: "#f3f4f6", text: "#4b5563" };
  return (
    <span style={{ background: c.bg, color: c.text, padding: "0.2rem 0.625rem", borderRadius: 999, fontSize: "0.72rem", fontWeight: 500, flexShrink: 0 }}>
      {status.replace("_", " ")}
    </span>
  );
}
