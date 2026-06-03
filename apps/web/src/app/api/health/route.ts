import { NextResponse } from "next/server";

// Liveness/readiness probe. Extend with a DB ping once infra is provisioned.
export function GET() {
  return NextResponse.json({ status: "ok", service: "hr-web" });
}
