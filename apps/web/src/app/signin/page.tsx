import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { signIn } from "@/auth";

// Sign-in page. Auth.js redirects unauthenticated visitors of protected routes
// here (see middleware + auth.config `pages.signIn`).
//
// The production path is email + password (the `password` provider). The
// email-only `dev-login` form is rendered only in local dev (same gate as the
// provider in auth.ts), so production users only ever see the credential form.
const devLoginEnabled =
  process.env.NODE_ENV !== "production" &&
  process.env.AUTH_DEV_LOGIN === "true";

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  async function passwordSignIn(formData: FormData) {
    "use server";
    try {
      await signIn("password", {
        email: formData.get("email"),
        password: formData.get("password"),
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

  async function devSignIn(formData: FormData) {
    "use server";
    try {
      await signIn("dev-login", {
        email: formData.get("email"),
        redirectTo: "/dashboard",
      });
    } catch (error) {
      if (error instanceof AuthError) {
        redirect("/signin?error=invalid");
      }
      throw error;
    }
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 420 }}>
      <h1>Sign in</h1>
      <PasswordForm action={passwordSignIn} searchParams={searchParams} />
      {devLoginEnabled ? (
        <DevLoginForm action={devSignIn} />
      ) : null}
    </main>
  );
}

async function PasswordForm({
  action,
  searchParams,
}: {
  action: (formData: FormData) => Promise<void>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <form action={action} style={{ display: "grid", gap: "0.75rem" }}>
      {error ? (
        <p role="alert" style={{ color: "#b00020" }}>
          Invalid email or password.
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
      <label style={{ display: "grid", gap: "0.25rem" }}>
        Password
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
        />
      </label>
      <button type="submit">Sign in</button>
    </form>
  );
}

function DevLoginForm({
  action,
}: {
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form
      action={action}
      style={{
        display: "grid",
        gap: "0.75rem",
        marginTop: "2rem",
        paddingTop: "1.5rem",
        borderTop: "1px solid #ddd",
      }}
    >
      <p style={{ color: "#666", margin: 0 }}>
        Dev login: enter the email of an existing user (no password). For local
        development only.
      </p>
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
      <button type="submit">Dev sign in</button>
    </form>
  );
}
