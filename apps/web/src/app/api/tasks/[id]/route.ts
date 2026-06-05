import { NextResponse } from "next/server";

import { setTaskStatus } from "@/lib/data";
import { getActiveOrgId } from "@/lib/org";
import { updateTaskSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const organizationId = await getActiveOrgId();
  if (!organizationId) {
    return NextResponse.json({ error: "no_active_organization" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const { id } = await params;
  const task = await setTaskStatus(organizationId, id, parsed.data);
  if (!task) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ task });
}
