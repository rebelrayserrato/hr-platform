// Skills — coming soon stub.
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function SkillsPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  return (
    <div style={{ padding: "2rem", maxWidth: 960, margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0 0 0.5rem", color: "#111827" }}>Skills</h1>
      <p style={{ color: "#6b7280", marginBottom: "2rem" }}>Reusable operating instructions for agents.</p>
      <div style={{ background: "#fff", border: "1px dashed #d1d5db", borderRadius: 8, padding: "3rem", textAlign: "center", color: "#9ca3af" }}>
        Coming soon.
        <div style={{ marginTop: "1rem" }}>
          <Link href={`/axarium/${companyId}`} style={{ color: "#2563eb", textDecoration: "none", fontSize: "0.875rem" }}>← Back to dashboard</Link>
        </div>
      </div>
    </div>
  );
}
