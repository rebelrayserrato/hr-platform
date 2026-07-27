"use client";

// Interactive org chart: a recursive, collapsible tree rendered from the
// serialized reporting forest (see getOrgChart). Each node can expand/collapse
// its subtree and offers an "Add subordinate" shortcut that pre-fills the
// new-agent form with this node as the manager.
import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Circle, Plus } from "lucide-react";

import type { OrgChartNode } from "@/lib/axarium/orgchart";

const STATUS_DOT: Record<string, string> = {
  draft: "#9ca3af",
  active: "#16a34a",
  running: "#2563eb",
  idle: "#9ca3af",
  paused: "#ca8a04",
  budget_paused: "#ea580c",
  error: "#dc2626",
  terminated: "#3f3f46",
};

function Node({
  node,
  companyId,
  depth,
}: {
  node: OrgChartNode;
  companyId: string;
  depth: number;
}) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.directReports.length > 0;
  const dot = STATUS_DOT[node.status] ?? "#9ca3af";

  return (
    <div style={{ marginLeft: depth > 0 ? "0.25rem" : 0 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.625rem",
          padding: "0.5rem 0.75rem",
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          marginBottom: "0.5rem",
          maxWidth: 440,
        }}
      >
        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Collapse" : "Expand"}
          disabled={!hasChildren}
          style={{
            border: "none",
            background: "transparent",
            cursor: hasChildren ? "pointer" : "default",
            padding: 0,
            display: "flex",
            color: hasChildren ? "#6b7280" : "transparent",
          }}
        >
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>

        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: "#f3f4f6",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            fontSize: "0.85rem",
            flexShrink: 0,
          }}
        >
          {node.name[0]?.toUpperCase()}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Link
              href={`/axarium/${companyId}/agents/${node.id}`}
              style={{
                fontWeight: 600,
                fontSize: "0.85rem",
                color: "#111827",
                textDecoration: "none",
              }}
            >
              {node.name}
            </Link>
            <Circle size={7} fill={dot} color={dot} />
          </div>
          {node.title && (
            <div style={{ color: "#6b7280", fontSize: "0.72rem" }}>{node.title}</div>
          )}
        </div>

        <span
          style={{
            fontSize: "0.66rem",
            fontWeight: 600,
            color: "#6b7280",
            background: "#f3f4f6",
            padding: "0.1rem 0.4rem",
            borderRadius: 4,
            textTransform: "uppercase",
            letterSpacing: "0.02em",
          }}
        >
          {node.adapterType}
        </span>

        {hasChildren && (
          <span style={{ color: "#9ca3af", fontSize: "0.72rem", flexShrink: 0 }}>
            {node.directReports.length}
          </span>
        )}

        <Link
          href={`/axarium/${companyId}/agents/new?managerId=${node.id}`}
          title="Add subordinate"
          style={{ display: "flex", color: "#9ca3af" }}
        >
          <Plus size={15} />
        </Link>
      </div>

      {hasChildren && open && (
        <div
          style={{
            marginLeft: "1.35rem",
            borderLeft: "2px solid #e5e7eb",
            paddingLeft: "1.1rem",
            marginBottom: "0.25rem",
          }}
        >
          {node.directReports.map((child) => (
            <Node
              key={child.id}
              node={child}
              companyId={companyId}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function OrgTree({
  tree,
  companyId,
}: {
  tree: OrgChartNode[];
  companyId: string;
}) {
  return (
    <div>
      {tree.map((root) => (
        <Node key={root.id} node={root} companyId={companyId} depth={0} />
      ))}
    </div>
  );
}
