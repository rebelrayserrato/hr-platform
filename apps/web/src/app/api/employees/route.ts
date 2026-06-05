import { NextResponse } from "next/server";

import { createEmployee, listEmployeesWithProgress } from "@/lib/data";
import { getActiveOrgId } from "@/lib/org";
import { createEmployeeSchema } from "@/lib/validation";

// Tenant data must never be statically cached.
export const dynamic = "force-dynamic";

export async function GET() {
  const organizationId = await getActiveOrgId();
  if (!organizationId) {
    return NextResponse.json({ error: "no_active_organization" }, { status: 400 });
  }
  const employees = await listEmployeesWithProgress(organizationId);
  return NextResponse.json({ employees });
}

export async function POST(request: Request) {
  const organizationId = await getActiveOrgId();
  if (!organizationId) {
    return NextResponse.json({ error: "no_active_organization" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createEmployeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const employee = await createEmployee(organizationId, parsed.data);
  return NextResponse.json({ employee }, { status: 201 });
}
