// Server-side helpers for reading the authenticated session and its org context.
import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/auth";

/** Redirect target used when a protected handler has no session. */
const SIGN_IN_PATH = "/signin";

/**
 * Return the current session, or redirect to sign-in. Use in protected Server
 * Components / route handlers when an authenticated user is required. The
 * non-null return lets callers read `session.user.id` without re-checking.
 */
export async function requireSession() {
  const session = await auth();
  if (!session?.user) redirect(SIGN_IN_PATH);
  return session;
}

/**
 * Resolve the active organizationId from the session, or `null` if there is no
 * session or the user belongs to no organization. This is the auth-derived
 * source of truth that {@link import("./org").getActiveOrgId} prefers.
 */
export async function getSessionOrgId(): Promise<string | null> {
  const session = await auth();
  return session?.activeOrgId ?? null;
}
