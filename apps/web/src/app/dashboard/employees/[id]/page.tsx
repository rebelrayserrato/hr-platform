import Link from "next/link";
import { notFound } from "next/navigation";

import { getEmployee } from "@/lib/data";
import { requireAdmin } from "@/lib/rbac";

import { EditEmployeeForm } from "./EditEmployeeForm";

export const dynamic = "force-dynamic";

export default async function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAdmin();
  const { id } = await params;
  const employee = await getEmployee(ctx.organizationId, id);
  if (!employee) notFound();

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 560, margin: "0 auto" }}>
      <p>
        <Link href="/dashboard">← Back to roster</Link>
      </p>
      <h1>
        Edit {employee.firstName} {employee.lastName}
      </h1>
      <EditEmployeeForm employee={employee} />
    </main>
  );
}
