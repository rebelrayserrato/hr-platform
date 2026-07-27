// Organizational chart — tree of reporting relationships.
import React from "react";
import Link from "next/link";
import { Circle, Plus } from "lucide-react";

import { prisma } from "@hr/db";

import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

type Agent = Awaited<ReturnType<typeof listAgents>>[number];

const statusDot: Record<string, string> = {
  draft: "#9ca3af",
  active: "#16a34a",
  paused: "#ca8a04",
  terminated: "#dc2626",
};

function AgentNode({
  agent,
  agents,
  companyId,
  depth,
}: {
  agent: Agent;
  agents: Agent[];
  companyId: string;
  depth: number;
}) {
  const children = agents.filter((a) => a.managerAgentId === agent.id);
  const dot = statusDot[agent.status] ?? "#9ca3af";

  return (
    <div style={{ marginLeft: depth > 0 ? "2rem" : 0 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          padding: "0.625rem 0.875rem",
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          marginBottom: "0.5rem",
          maxWidth: 380,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "#f3f4f6",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            fontSize: "0.9rem",
            flexShrink: 0,
          }}
        >
          {agent.name[0]?.toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Link
              href={`/axarium/${companyId}/agents/${agent.id}`}
              style={{ fontWeight: 600, fontSize: "0.875rem", color: "#111827", textDecoration: "none" }}
            >
              {agent.name}
            </Link>
            <Circle size={7} fill={dot} color={dot} />
          </div>
          {agent.title && (
            <div style={{ color: "#6b7280", fontSize: "0.75rem" }}>{agent.title}</div>
          )}
        </div>
        {children.length > 0 && (
          <span style={{ color: "#9ca3af", fontSize: "0.72rem", flexShrink: 0 }}>
            {children.length} report{children.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Vertical connector + children */}
      {children.length > 0 && (
        <div style={{ marginLeft: "1.1rem", borderLeft: "2px solid #e5e7eb", paddingLeft: "1.1rem", marginBottom: "0.5rem" }}>
          {children.map((child) => (
            <AgentNode
              key={child.id}
              agent={child}
              agents={agents}
              companyId={companyId}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default async function OrgPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;
  const agents = await listAgents(prisma, companyId);

  // Top-level agents (no manager).
  const roots = agents.filter((a) => !a.managerAgentId);

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>
            Organization
          </h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            {agents.length} agent{agents.length !== 1 ? "s" : ""} — reporting hierarchy
          </p>
        </div>
        <Link
          href={`/axarium/${companyId}/agents/new`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            background: "#111827",
            color: "#fff",
            padding: "0.5rem 1rem",
            borderRadius: 6,
            textDecoration: "none",
            fontWeight: 500,
            fontSize: "0.875rem",
          }}
        >
          <Plus size={16} /> Add agent
        </Link>
      </div>

      {agents.length === 0 ? (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 8,
            padding: "3rem",
            textAlign: "center",
            color: "#9ca3af",
          }}
        >
          No agents yet.{" "}
          <Link href={`/axarium/${companyId}/agents/new`} style={{ color: "#2563eb" }}>
            Add one
          </Link>
          .
        </div>
      ) : (
        <div>
          {roots.length === 0 ? (
            // All agents have managers — show flat list as fallback.
            agents.map((a) => (
              <AgentNode key={a.id} agent={a} agents={agents} companyId={companyId} depth={0} />
            ))
          ) : (
            roots.map((root) => (
              <AgentNode key={root.id} agent={root} agents={agents} companyId={companyId} depth={0} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
