import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 640 }}>
      <h1>HR Platform</h1>
      <p>
        HR consultation tooling and the HR SaaS product, built on this monorepo.
        The tenant foundation — organizations, authenticated users with roles, and
        the canonical employee roster — is the base everything else builds on.
      </p>
      <ul style={{ lineHeight: 1.9 }}>
        <li>
          <Link href="/signup" style={{ fontWeight: 600 }}>
            → Create an organization
          </Link>{" "}
          (admin sign-up)
        </li>
        <li>
          <Link href="/signin" style={{ fontWeight: 600 }}>
            → Sign in
          </Link>{" "}
          — admins land on the roster, employees on their own record
        </li>
      </ul>
      <p>
        See <code>docs/adr/</code> for architecture decisions and{" "}
        <code>README.md</code> to get started.
      </p>
    </main>
  );
}
