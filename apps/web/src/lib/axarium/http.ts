// Route-handler glue for the Axarium API: resolve the authenticated principal
// from the JWT session, and translate thrown errors into JSON responses with
// the right status. Keeping this in one place means every route maps failures
// (auth, isolation, validation) identically.
import "server-only";

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { auth } from "@/auth";

import type { AxPrincipal } from "./authz";
import { AxError, UnauthorizedError } from "./errors";

/** Resolve the current human principal from the session, or 401. */
export async function resolvePrincipal(): Promise<AxPrincipal> {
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
