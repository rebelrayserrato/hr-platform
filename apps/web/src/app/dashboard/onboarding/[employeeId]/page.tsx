import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdmin } from "@/lib/rbac";
import { getOnboarding } from "@/lib/onboarding-data";

import { toggleTaskAction } from "../actions";
import { ProgressBar } from "../ProgressBar";
import { StatusBadge } from "../StatusBadge";

export const dynamic = "force-dynamic";

export default async function EmployeeOnboardingPage({
  params,
}: {
  params: Promise<{ employeeId: string }>;
}) {
  const ctx = await requireAdmin();
  const { employeeId } = await params;
  const detail = await getOnboarding(ctx.organizationId, employeeId);
  if (!detail) notFound();

  const { employee, tasks, progress, state } = detail;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 760, margin: "0 auto" }}>
      <p>
        <Link href="/dashboard/onboarding">← All new hires</Link>
      </p>

      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <h1 style={{ margin: 0 }}>
          {employee.firstName} {employee.lastName}
        </h1>
        <StatusBadge state={state} />
      </div>
      <p style={{ color: "#4b5563", marginTop: "0.25rem" }}>
        {employee.department ?? "—"} · {employee.workEmail}
      </p>

      <div style={{ margin: "1.5rem 0" }}>
        <ProgressBar progress={progress} />
      </div>

      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.6rem" }}>
        {tasks.map((task) => {
          const done = task.status === "DONE";
          return (
            <li
              key={task.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "0.75rem",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                padding: "0.75rem 1rem",
                background: done ? "#f0fdf4" : "white",
              }}
            >
              <form action={toggleTaskAction}>
                <input type="hidden" name="taskId" value={task.id} />
                <input type="hidden" name="employeeId" value={employee.id} />
                <input type="hidden" name="status" value={done ? "PENDING" : "DONE"} />
                <button
                  type="submit"
                  aria-label={done ? "Mark as not done" : "Mark as done"}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    border: "1px solid #9ca3af",
                    background: done ? "#15803d" : "white",
                    color: "white",
                    cursor: "pointer",
                    lineHeight: 1,
                  }}
                >
                  {done ? "✓" : ""}
                </button>
              </form>
              <div>
                <div style={{ fontWeight: 600, textDecoration: done ? "line-through" : "none" }}>
                  {task.title}
                </div>
                {task.description ? (
                  <div style={{ color: "#6b7280", fontSize: "0.85rem" }}>{task.description}</div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
