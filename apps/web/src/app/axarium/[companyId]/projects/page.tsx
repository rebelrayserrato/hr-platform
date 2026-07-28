// Projects — list of company projects.
import React from "react";
import Link from "next/link";
import { FolderOpen } from "lucide-react";

import { prisma } from "@hr/db";

import { listProjects } from "@/lib/axarium/projects";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

const statusColors: Partial<Record<string, { bg: string; text: string }>> = {
  active:   { bg: "#f0fdf4", text: "#15803d" },
  planning: { bg: "#eff6ff", text: "#1d4ed8" },
  paused:   { bg: "#fef9c3", text: "#92400e" },
  done:     { bg: "#f3f4f6", text: "#4b5563" },
};
const DEFAULT_SC = { bg: "#f3f4f6", text: "#4b5563" };

export default async function ProjectsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const [projects, agents] = await Promise.all([
    listProjects(prisma, companyId),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Projects</h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            {projects.length} project{projects.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href={`/axarium/${companyId}/projects/new`}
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
          <FolderOpen size={13} /> New project
        </Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
        {projects.length === 0 ? (
          <div style={{ gridColumn: "1/-1", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "3rem", textAlign: "center" }}>
            <FolderOpen size={32} color="#d1d5db" style={{ margin: "0 auto 1rem" }} />
            <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>
              No projects yet. Projects group related tasks and goals.
            </p>
          </div>
        ) : (
          projects.map((project) => {
            const sc = statusColors[project.status] ?? DEFAULT_SC;
            const lead = project.leadAgentId ? agentMap.get(project.leadAgentId) : null;

            return (
              <div
                key={project.id}
                style={{
                  background: "#fff",
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  padding: "1.25rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "#111827" }}>{project.name}</div>
                  <span
                    style={{
                      background: sc.bg,
                      color: sc.text,
                      padding: "0.15rem 0.5rem",
                      borderRadius: 999,
                      fontSize: "0.72rem",
                      fontWeight: 500,
                      flexShrink: 0,
                    }}
                  >
                    {project.status}
                  </span>
                </div>

                {project.key && (
                  <code style={{ fontSize: "0.75rem", color: "#9ca3af" }}>{project.key}</code>
                )}

                {project.description && (
                  <p style={{ fontSize: "0.8rem", color: "#6b7280", margin: 0 }}>
                    {project.description}
                  </p>
                )}

                <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  {lead ? (
                    <Link
                      href={`/axarium/${companyId}/agents/${lead.id}`}
                      style={{ fontSize: "0.78rem", color: "#6b7280", textDecoration: "none" }}
                    >
                      Lead: {lead.name}
                    </Link>
                  ) : (
                    <span style={{ fontSize: "0.78rem", color: "#9ca3af" }}>No lead</span>
                  )}
                  <span style={{ fontSize: "0.72rem", color: "#9ca3af" }}>
                    {new Date(project.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
