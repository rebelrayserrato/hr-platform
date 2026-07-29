// Route-handler glue for the Axarium API: resolve the authenticated principal
// from the JWT session, and translate thrown errors into JSON responses with
// the right status. Keeping this in one place means every route maps failures
// (auth, isolation, validation) identically.
import "server-only";

import { timingSafeEqual } from "node:crypto";

import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { prisma } from "@hr/db";

import { auth } from "@/auth";

import type { AxPrincipal } from "./authz";
import { AxError, UnauthorizedError } from "./errors";

// Header injected by the owner-gated nginx gateway (RAYAAAA-346) AFTER its
// `auth_request /_re_authz` owner check passes. It carries a shared secret that
// only nginx knows. nginx MUST unconditionally strip any client-supplied value
// of this header before setting its own, so the browser can never forge it.
const GATEWAY_HEADER = "x-axarium-gateway";

/** Constant-time secret comparison; safe (and false) on unequal lengths. */
function secretsMatch(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  // timingSafeEqual requires equal-length buffers; a length mismatch is an
  // immediate non-match (the secret length is not itself sensitive here).
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Trusted-proxy owner mode. When the request carries a valid `X-Axarium-Gateway`
 * secret, treat the principal as the configured owner and skip NextAuth — this
 * is how Ray's existing `rayserrsolutions.com/admin` session reaches Axarium
 * with no second login. Returns `null` when gateway mode is not in play so the
 * caller falls back to the normal session check.
 *
 * Fail-closed: gateway mode is only ever active when BOTH `AXARIUM_GATEWAY_TOKEN`
 * and `AXARIUM_OWNER_EMAIL` are configured. A missing/empty token means no
 * header value can match, so an unconfigured deployment cannot be bypassed.
 */
async function resolveGatewayPrincipal(): Promise<AxPrincipal | null> {
  const token = process.env.AXARIUM_GATEWAY_TOKEN;
  const ownerEmail = process.env.AXARIUM_OWNER_EMAIL;
  if (!token || !ownerEmail) return null;

  const presented = (await headers()).get(GATEWAY_HEADER);
  if (!presented || !secretsMatch(presented, token)) return null;

  // The secret authenticates the gateway; the configured owner email selects
  // which principal it acts as (so company memberships resolve to Ray's user).
  const owner = await prisma.user.findUnique({
    where: { email: ownerEmail },
    select: { id: true },
  });
  if (!owner) {
    // Gateway is configured but the owner account is missing — deny rather than
    // silently fall through to a (cookie-less) session check.
    throw new UnauthorizedError("Gateway owner account not found");
  }
  return { userId: owner.id };
}

/**
 * Resolve the current principal: the trusted gateway owner when a valid gateway
 * secret is present, otherwise the human behind the NextAuth session, or 401.
 */
export async function resolvePrincipal(): Promise<AxPrincipal> {
  const gatewayPrincipal = await resolveGatewayPrincipal();
  if (gatewayPrincipal) return gatewayPrincipal;

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new UnauthorizedError();
  return { userId };
}

/** Parse a JSON request body, tolerating an empty body as `{}`. */
export async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new AxError(400, "invalid_json", "Request body is not valid JSON");
  }
}

/**
 * Run a route handler, converting known failures into JSON error responses:
 *   - {@link AxError}      -> its `status` + `{ error: { code, message } }`
 *   - {@link ZodError}     -> 400 with field issues
 *   - anything else        -> 500 (and rethrow for the platform to log)
 */
export async function runHandler(
  fn: () => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true });
  } catch (err) {
    if (err instanceof AxError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.status },
      );
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: { code: "invalid_input", issues: err.issues } },
        { status: 400 },
      );
    }
    throw err;
  }
}
