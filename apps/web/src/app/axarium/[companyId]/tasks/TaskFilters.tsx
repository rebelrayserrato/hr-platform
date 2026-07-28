"use client";

// Filter/sort toolbar for the tasks list & board. All state lives in the URL
// query string (?status=todo,in_progress&priority=high&assignee=…&q=…&sort=…&
// view=board) so views are shareable and the RSC page can render from them.
import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutList, Kanban, Plus } from "lucide-react";
import Link from "next/link";

const STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "cancelled",
] as const;

const PRIORITIES: { value: string; label: string }[] = [
  { value: "critical", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

interface Agent {
  id: string;
  name: string;
  title?: string | null;
}

function csv(v: string | null): string[] {
  return v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

export function TaskFilters({
  companyId,
  agents,
}: {
  companyId: string;
  agents: Agent[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const view = params.get("view") === "board" ? "board" : "list";
  const status = csv(params.get("status"));
  const priority = csv(params.get("priority"));
  const assignee = params.get("assignee") ?? "";
  const sort = params.get("sort") ?? "updatedAt";

  const [search, setSearch] = useState(params.get("q") ?? "");
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  function push(next: URLSearchParams) {
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    push(next);
  }

  function toggleCsv(key: string, value: string, current: string[]) {
    const set = new Set(current);
    if (set.has(value)) set.delete(value);
    else set.add(value);
    setParam(key, Array.from(set).join(","));
  }

  // Debounced search → ?q=
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      const current = params.get("q") ?? "";
      if (search !== current) setParam("q", search || null);
    }, 300);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const chip = (active: boolean): React.CSSProperties => ({
    padding: "0.25rem 0.625rem",
    borderRadius: 999,
    fontSize: "0.75rem",
    fontWeight: active ? 600 : 400,
    background: active ? "#111827" : "#f3f4f6",
    color: active ? "#fff" : "#4b5563",
    border: "none",
    cursor: "pointer",
  });

  const control: React.CSSProperties = {
    padding: "0.35rem 0.5rem",
    border: "1px solid #d1d5db",
    borderRadius: 6,
    fontSize: "0.8rem",
    background: "#fff",
    outline: "none",
  };

  const viewBtn = (active: boolean): React.CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: "0.35rem",
    padding: "0.35rem 0.7rem",
    fontSize: "0.8rem",
    fontWeight: 500,
    border: "1px solid #e5e7eb",
    background: active ? "#111827" : "#fff",
    color: active ? "#fff" : "#4b5563",
    cursor: "pointer",
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginBottom: "1.25rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
        {/* View toggle */}
        <div style={{ display: "inline-flex", borderRadius: 6, overflow: "hidden" }}>
          <button type="button" onClick={() => setParam("view", null)} style={{ ...viewBtn(view === "list"), borderRadius: "6px 0 0 6px" }}>
            <LayoutList size={14} /> List
          </button>
          <button type="button" onClick={() => setParam("view", "board")} style={{ ...viewBtn(view === "board"), borderLeft: "none", borderRadius: "0 6px 6px 0" }}>
            <Kanban size={14} /> Board
          </button>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title…"
          style={{ ...control, flex: 1, minWidth: 160 }}
        />

        <select value={assignee} onChange={(e) => setParam("assignee", e.target.value || null)} style={control}>
          <option value="">All assignees</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        <select value={sort} onChange={(e) => setParam("sort", e.target.value === "updatedAt" ? null : e.target.value)} style={control}>
          <option value="updatedAt">Updated</option>
          <option value="createdAt">Created</option>
          <option value="priority">Priority</option>
        </select>

        <Link
          href={`/axarium/${companyId}/tasks/new`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.4rem",
            background: "#111827",
            color: "#fff",
            padding: "0.4rem 0.85rem",
            borderRadius: 6,
            textDecoration: "none",
            fontWeight: 500,
            fontSize: "0.8rem",
          }}
        >
          <Plus size={14} /> New Task
        </Link>
      </div>

      {/* Status chips */}
      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: "0.72rem", color: "#9ca3af", fontWeight: 600, marginRight: "0.25rem" }}>STATUS</span>
        {STATUSES.map((s) => (
          <button key={s} type="button" onClick={() => toggleCsv("status", s, status)} style={chip(status.includes(s))}>
            {s.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Priority chips */}
      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: "0.72rem", color: "#9ca3af", fontWeight: 600, marginRight: "0.25rem" }}>PRIORITY</span>
        {PRIORITIES.map((p) => (
          <button key={p.value} type="button" onClick={() => toggleCsv("priority", p.value, priority)} style={chip(priority.includes(p.value))}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
