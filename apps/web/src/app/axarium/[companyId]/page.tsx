// Axarium company dashboard — summary metrics, recent activity.
import React from "react";
import Link from "next/link";
import { Users, CheckSquare, Clock, Activity, ChevronRight } from "lucide-react";

import { prisma } from "@hr/db";

import { listAgents } from "@/lib/axarium/agents";
import { listIssues } from "@/lib/axarium/issues";
import { resolvePrincipal } from "@/lib/axarium/http";

export const dynamic = "force-dynamic";

function MetricCard({ label, value, icon, href }: { label: string; value: number | string; icon: React.ReactNode; href: string }) {
  return (
    <Link href={href} style={{ textDecoration: "none" }}>
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1.25rem 1.5rem", display: "flex", alignItems: "center", gap: "1rem", transition: "border-color 0.15s" }}>
        <div style={{ width: 40, height: 40, borderRadius: 8, background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {icon}
        </div>
        <div>
          <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "#111827", lineHeight: 1 }}>{value}</div>
          <div style={{ color: "#6b7280", fontSize: "0.8rem", marginTop: "0.25rem" }}>{label}</div>
        </div>
      </div>
    </Link>
  );
}

export default async function DashboardPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  const principal = await resolvePrincipal();

  const [agents, allIssues] = await Promise.all([
    listAgents(prisma, companyId),
    listIssues(prisma, companyId),
  ]);
  void principal;

  const activeAgents = agents.filter(a => a.status === "active").length;
  const openIssues = allIssues.filter(i => !["done", "cancelled"].includes(i.status)).length;
  const inProgressIssues = allIssues.filter(i => i.status === "in_progress").length;
  const recentIssues = allIssues.slice(0, 5);

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Dashboard</h1>
      </div>

      {/* Metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        <MetricCard label="Active agents" value={activeAgents} icon={<Users size={20} color="#6b7280" />} href={`/axarium/${companyId}/agents`} />
        <MetricCard label="Open tasks" value={openIssues} icon={<CheckSquare size={20} color="#6b7280" />} href={`/axarium/${companyId}/tasks`} />
        <MetricCard label="In progress" value={inProgressIssues} icon={<Clock size={20} color="#6b7280" />} href={`/axarium/${companyId}/tasks?status=in_progress`} />
        <MetricCard label="Total agents" value={agents.length} icon={<Activity size={20} color="#6b7280" />} href={`/axarium/${companyId}/agents`} />
      </div>

      {/* Recent tasks */}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        <div style={{ padding: "1rem 1.5rem", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 600 }}>Recent tasks</h2>
          <Link href={`/axarium/${companyId}/tasks`} style={{ color: "#6b7280", fontSize: "0.8rem", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.25rem" }}>
            View all <ChevronRight size={14} />
          </Link>
        </div>
        {recentIssues.length === 0 ? (
          <div style={{ padding: "2rem", textAlign: "center", color: "#6b7280" }}>No tasks yet.</div>
        ) : (
          recentIssues.map((issue) => (
            <Link key={issue.id} href={`/axarium/${companyId}/tasks/${issue.id}`} style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.75rem 1.5rem", borderBottom: "1px solid #f3f4f6", textDecoration: "none", color: "#111827" }}>
              <span style={{ fontFamily: "monospace", fontSize: "0.78rem", color: "#9ca3af", flexShrink: 0 }}>{issue.identifier}</span>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.875rem" }}>{issue.title}</span>
              <StatusBadge status={issue.status} />
            </Link>
          ))
        )}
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
