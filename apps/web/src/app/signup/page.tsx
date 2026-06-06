import Link from "next/link";
import { redirect } from "next/navigation";

import { provisionOrganization } from "@hr/db";

import { createOrgSchema } from "@/lib/validation";

// Org sign-up: create a tenant + its first ADMIN, then send the admin to sign in
// (RAYAAAA-13 acceptance: "an admin can create an org and sign in"). Org creation
// is the one pre-tenant write; it goes through @hr/db `provisionOrganization`,
// which scopes the insert to the new org id so RLS still holds.
export const dynamic = "force-dynamic";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  async function createOrg(formData: FormData) {
    "use server";
    const parsed = createOrgSchema.safeParse({
      organizationName: formData.get("organizationName"),
      adminEmail: formData.get("adminEmail"),
      adminName: formData.get("adminName") ?? "",
      adminPassword: formData.get("adminPassword"),
    });
    if (!parsed.success) redirect("/signup?error=invalid");

    const slug =
      parsed.data.organizationName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "org";

    try {
      await provisionOrganization({
        organizationName: parsed.data.organizationName,
        // Suffix keeps the slug unique without a lookup loop (cheap for v1).
        organizationSlug: `${slug}-${Date.now().toString(36)}`,
        adminEmail: parsed.data.adminEmail,
        adminName: parsed.data.adminName ?? null,
        adminPassword: parsed.data.adminPassword,
      });
    } catch {
      redirect("/signup?error=failed");
    }
    redirect(`/signin?created=1`);
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 460 }}>
      <h1>Create your organization</h1>
      <p style={{ color: "#4b5563" }}>
        Sets up a new tenant and makes you its admin. You&apos;ll sign in next.
      </p>
      {error ? (
        <p role="alert" style={{ color: "#b00020" }}>
          {error === "invalid"
            ? "Please provide a valid organization name and admin email."
            : "Could not create the organization. Try a different name."}
        </p>
      ) : null}
      <form action={createOrg} style={{ display: "grid", gap: "0.75rem" }}>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Organization name
          <input name="organizationName" required maxLength={160} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Admin email
          <input name="adminEmail" type="email" required autoComplete="email" />
        </label>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Password
          <input
            name="adminPassword"
            type="password"
            required
            minLength={8}
            maxLength={200}
            autoComplete="new-password"
          />
        </label>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Your name (optional)
          <input name="adminName" maxLength={160} />
        </label>
        <button type="submit" style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
          Create organization
        </button>
      </form>
      <p style={{ marginTop: "1.5rem" }}>
        Already have an account? <Link href="/signin">Sign in</Link>
      </p>
    </main>
  );
}
