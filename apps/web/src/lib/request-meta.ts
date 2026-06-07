// Capture best-effort request metadata (source IP + user-agent) for the audit
// trail and acknowledgement records (RAYAAAA-22).
//
// PII: the values returned here are PII tied to an acknowledgement/audit row and
// must be stored under the same tenant-isolation + (future) retention rules as
// the rest of the employee record. Capture only at the point of an audited
// action; never log it elsewhere.
import "server-only";

import { headers } from "next/headers";

import type { RequestMeta } from "./acknowledgements";

/**
 * Resolve the caller's source IP from the proxy chain. Behind our Caddy reverse
 * proxy (see Caddyfile / ADR-0004) the client IP is the first hop in
 * `x-forwarded-for`; we fall back to `x-real-ip`. Returns null when neither is
 * present (e.g. direct local requests).
 */
function resolveIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 100);
  }
  const realIp = h.get("x-real-ip");
  return realIp ? realIp.trim().slice(0, 100) : null;
}

/** Capture {ipAddress, userAgent} from the current request headers. */
export async function requestMeta(): Promise<RequestMeta> {
  const h = await headers();
  const userAgent = h.get("user-agent");
  return {
    ipAddress: resolveIp(h),
    userAgent: userAgent ? userAgent.slice(0, 1000) : null,
  };
}
