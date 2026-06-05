// Resolve the "current organization" for a request.
//
// The active tenant is derived, in priority order:
//   1. The authenticated Auth.js session's membership (`session.activeOrgId`),
//      resolved at sign-in from the user's Membership records. This is the
//      source of truth once a user is signed in.
//   2. DEV-ONLY fallback for unauthenticated requests: the `x-org-id` header or
//      the `DEMO_ORG_ID` env var, so the onboarding demo and scripts keep
//      working without a login. This fallback is ignored in production.
//
// Everything downstream flows through `withOrg`, so this remains the single
// chokepoint for tenant resolution.
import { headers } from "next/headers";

import { getSessionOrgId } from "./session";

export class NoActiveOrgError extends Error {
  constructor() {
    super(
      "No active organization. Sign in, or (dev only) set DEMO_ORG_ID / send an x-org-id header.",
    );
    this.name = "NoActiveOrgError";
  }
}

/** Returns the active organizationId, or `null` if none is resolvable. */
export async function getActiveOrgId(): Promise<string | null> {
  const sessionOrg = await getSessionOrgId();
  if (sessionOrg) return sessionOrg;

  // Unauthenticated dev fallback only — never trust client-supplied org in prod.
  if (process.env.NODE_ENV === "production") return null;
  const headerOrg = (await headers()).get("x-org-id")?.trim();
  if (headerOrg) return headerOrg;
  const envOrg = process.env.DEMO_ORG_ID?.trim();
  return envOrg ? envOrg : null;
}

/** Like {@link getActiveOrgId} but throws when no tenant is resolvable. */
export async function requireActiveOrgId(): Promise<string> {
  const orgId = await getActiveOrgId();
  if (!orgId) throw new NoActiveOrgError();
  return orgId;
}
