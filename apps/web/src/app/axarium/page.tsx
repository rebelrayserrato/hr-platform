// Axarium entry point — lists all companies the signed-in user belongs to and
// lets them pick one (or create their first company).
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, Plus } from "lucide-react";

import { prisma } from "@hr/db";

import { resolvePrincipal } from "@/lib/axarium/http";
import { listCompanies } from "@/lib/axarium/companies";

export const dynamic = "force-dynamic";

export default async function AxariumIndexPage() {
  let principal;
  try {
    principal = await resolvePrincipal();
  } catch {
    redirect("/signin");
  }

  const companies = await listCompanies(prisma, principal);

  if (companies.length === 1) {
    redirect(`/axarium/${companies[0]!.id}`);
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f9fafb", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <div style={{ maxWidth: 480, width: "100%" }}>
        <div style={{ marginBottom: "2rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0, color: "#111827" }}>Axarium</h1>
          <p style={{ color: "#6b7280", marginTop: "0.5rem" }}>Select a company to continue</p>
        </div>

        {companies.length === 0 ? (
          <div style={{ textAlign: "center", padding: "2rem", background: "#fff", borderRadius: 8, border: "1px solid #e5e7eb" }}>
            <Building2 size={48} style={{ color: "#9ca3af", margin: "0 auto 1rem" }} />
            <p style={{ color: "#6b7280", marginBottom: "1.5rem" }}>You are not a member of any company yet.</p>
            <Link href="/axarium/new-company" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#111827", color: "#fff", padding: "0.625rem 1.25rem", borderRadius: 6, textDecoration: "none", fontWeight: 500, fontSize: "0.875rem" }}>
              <Plus size={16} /> Create a company
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {companies.map((c) => (
              <Link key={c.id} href={`/axarium/${c.id}`} style={{ display: "flex", alignItems: "center", gap: "1rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "1rem 1.25rem", textDecoration: "none", color: "#111827" }}>
                <div style={{ width: 40, height: 40, borderRadius: 8, background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "1.125rem", flexShrink: 0 }}>
                  {c.issuePrefix[0]}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>{c.name}</div>
                  <div style={{ color: "#6b7280", fontSize: "0.8rem", marginTop: 2 }}>{c.issuePrefix}</div>
                </div>
              </Link>
            ))}
            <Link href="/axarium/new-company" style={{ display: "flex", alignItems: "center", gap: "0.75rem", color: "#6b7280", padding: "0.75rem 1.25rem", borderRadius: 8, border: "1px dashed #d1d5db", textDecoration: "none", fontSize: "0.875rem" }}>
              <Plus size={16} /> Create another company
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
