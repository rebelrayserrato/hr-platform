// Skills — reusable instruction sets for agents.
import React from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";

import { prisma } from "@hr/db";

import { listSkills } from "@/lib/axarium/skills";

export const dynamic = "force-dynamic";

const statusColors: Partial<Record<string, { bg: string; text: string }>> = {
  draft:    { bg: "#f9fafb", text: "#6b7280" },
  active:   { bg: "#f0fdf4", text: "#15803d" },
  archived: { bg: "#fef2f2", text: "#b91c1c" },
};
const DEFAULT_SC = { bg: "#f3f4f6", text: "#4b5563" };

export default async function SkillsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const skills = await listSkills(prisma, companyId);

  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>Skills</h1>
          <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
            Reusable operating instructions for agents — {skills.length} skill{skills.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href={`/axarium/${companyId}/skills/new`}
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
          <BookOpen size={13} /> New skill
        </Link>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {skills.length === 0 ? (
          <div style={{ padding: "3rem", textAlign: "center" }}>
            <BookOpen size={32} color="#d1d5db" style={{ margin: "0 auto 1rem" }} />
            <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>
              No skills yet. Skills package reusable instructions that agents can be assigned.
            </p>
          </div>
        ) : (
          skills.map((skill, i) => {
            const sc = statusColors[skill.status] ?? DEFAULT_SC;
            return (
              <div
                key={skill.id}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "1rem",
                  padding: "0.875rem 1.25rem",
                  borderBottom: i < skills.length - 1 ? "1px solid #f3f4f6" : "none",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: "0.875rem", color: "#111827" }}>{skill.name}</div>
                  {skill.description && (
                    <div style={{ color: "#6b7280", fontSize: "0.78rem", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {skill.description}
                    </div>
                  )}
                  <div style={{ marginTop: "0.375rem", fontSize: "0.72rem", color: "#9ca3af" }}>
                    {skill.content.length} chars · v{skill.version}
                  </div>
                </div>

                {skill.source && (
                  <span style={{ fontSize: "0.75rem", color: "#9ca3af", flexShrink: 0 }}>{skill.source}</span>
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
                  {skill.status}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
