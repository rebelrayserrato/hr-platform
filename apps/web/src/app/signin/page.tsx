import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { signIn } from "@/auth";

// Sign-in page. Auth.js redirects unauthenticated visitors of protected routes
// here (see middleware + auth.config `pages.signIn`).
//
// SCAFFOLD: the only provider is the DEV-ONLY email login. When real providers
// (OAuth/SSO) land, render their buttons here instead.
const devLoginEnabled =
  process.env.NODE_ENV !== "production" &&
  process.env.AUTH_DEV_LOGIN === "true";

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  async function devSignIn(formData: FormData) {
    "use server";
    try {
      await signIn("dev-login", {
        email: formData.get("email"),
        redirectTo: "/dashboard",
      });
    } catch (error) {
      // A successful sign-in throws a NEXT_REDIRECT (rethrown below). Only an
      // AuthError means the credentials were rejected.
      if (error instanceof AuthError) {
        redirect("/signin?error=invalid");
      }
      throw error;
    }
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 420 }}>
      <h1>Sign in</h1>
      {devLoginEnabled ? (
        <SignInForm action={devSignIn} searchParams={searchParams} />
      ) : (
        <p>
          Sign-in is not configured in this environment. Enable the local
          dev login by setting <code>AUTH_DEV_LOGIN=true</code> (non-production
          only), or wire a real Auth.js provider.
        </p>
      )}
    </main>
  );
}

async function SignInForm({
  action,
  searchParams,
}: {
  action: (formData: FormData) => Promise<void>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <form action={action} style={{ display: "grid", gap: "0.75rem" }}>
      <p style={{ color: "#666", marginTop: 0 }}>
        Dev login: enter the email of an existing user (no password). For local
        development only.
      </p>
      {error ? (
        <p role="alert" style={{ color: "#b00020" }}>
          No user found for that email.
        </p>
      ) : null}
      <label style={{ display: "grid", gap: "0.25rem" }}>
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </label>
      <button type="submit">Sign in</button>
    </form>
  );
}
