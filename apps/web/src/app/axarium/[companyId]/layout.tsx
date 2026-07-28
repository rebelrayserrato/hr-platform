// Axarium company shell — persistent sidebar + main content area.
// All company-scoped pages are nested under this layout.
import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { prisma } from "@hr/db";

import { getCompany } from "@/lib/axarium/companies";
import { resolvePrincipal } from "@/lib/axarium/http";
import { AxariumSidebar } from "./Sidebar";

export const dynamic = "force-dynamic";

export default async function CompanyLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  let principal;
  try {
    principal = await resolvePrincipal();
  } catch {
    redirect("/signin");
  }

  let company;
  try {
    company = await getCompany(prisma, companyId, principal);
    if (!company) redirect("/axarium");
  } catch {
    redirect("/axarium");
  }

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", fontFamily: "system-ui, -apple-system, sans-serif", fontSize: "0.875rem" }}>
      <AxariumSidebar companyId={companyId} companyName={company.name} issuePrefix={company.issuePrefix} />
      <main style={{ flex: 1, overflowY: "auto", background: "#f9fafb" }}>
        {children}
      </main>
    </div>
  );
}
