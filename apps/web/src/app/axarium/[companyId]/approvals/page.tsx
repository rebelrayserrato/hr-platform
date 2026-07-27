// Approvals — governed actions awaiting board review.
import React from "react";
import Link from "next/link";
import { CheckCircle, XCircle, Clock } from "lucide-react";

import { prisma } from "@hr/db";

import { listApprovals } from "@/lib/axarium/approvals";
import { listAgents } from "@/lib/axarium/agents";

export const dynamic = "force-dynamic";

import type { AxApprovalStatus } from "@hr/db";

const statusConfig: Partial<
  Record<AxApprovalStatus, { label: string; bg: string; text: string; icon: React.ReactNode }>
> = {
  pending: {
    label: "Pending",
    bg: "#fef9c3",
    text: "#92400e",
    icon: <Clock size={12} />,
  },
  approved: {
    label: "Approved",
    bg: "#f0fdf4",
    text: "#15803d",
    icon: <CheckCircle size={12} />,
  },
  rejected: {
    label: "Rejected",
    bg: "#fef2f2",
    text: "#b91c1c",
    icon: <XCircle size={12} />,
  },
  cancelled: {
    label: "Cancelled",
    bg: "#f9fafb",
    text: "#6b7280",
    icon: null,
  },
};

const DEFAULT_STATUS_CONFIG = { label: "Unknown", bg: "#f9fafb", text: "#6b7280", icon: null };

export default async function ApprovalsPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { companyId } = await params;

  const [approvals, agents] = await Promise.all([
    listApprovals(prisma, companyId, { limit: 50 }),
    listAgents(prisma, companyId),
  ]);

  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const pending = approvals.filter((a) => a.status === "pending");
  const resolved = approvals.filter((a) => a.status !== "pending");

  return (
    <div style={{ padding: "2rem", maxWidth: 860, margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#111827" }}>
          Approvals
        </h1>
        <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: "0.25rem 0 0" }}>
          Governed actions requiring board review
          {pending.length > 0 && (
            <span
              style={{
                marginLeft: "0.5rem",
                background: "#fef9c3",
                color: "#92400e",
                padding: "0.1rem 0.5rem",
                borderRadius: 999,
                fontSize: "0.72rem",
                fontWeight: 600,
              }}
            >
              {pending.length} pending
            </span>
          )}
        </p>
      </div>

      {approvals.length === 0 ? (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 8,
            padding: "3rem",
            textAlign: "center",
            color: "#9ca3af",
          }}
        >
          No approval requests yet.
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <section style={{ marginBottom: "2rem" }}>
              <h2
                style={{
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  color: "#374151",
                  margin: "0 0 0.75rem",
                }}
              >
                Pending ({pending.length})
              </h2>
              <ApprovalTable
                approvals={pending}
                agentMap={agentMap}
                companyId={companyId}
              />
            </section>
          )}

          {resolved.length > 0 && (
            <section>
              <h2
                style={{
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  color: "#374151",
                  margin: "0 0 0.75rem",
                }}
              >
                Resolved ({resolved.length})
              </h2>
              <ApprovalTable
                approvals={resolved}
                agentMap={agentMap}
                companyId={companyId}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ApprovalTable({
  approvals,
  agentMap,
  companyId,
}: {
  approvals: Awaited<ReturnType<typeof listApprovals>>;
  agentMap: Map<string, { name: string }>;
  companyId: string;
}) {
  return (
    <div
      style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}
    >
      {approvals.map((approval, i) => {
        const sc = statusConfig[approval.status] ?? DEFAULT_STATUS_CONFIG;
        const requester =
          approval.requestedByType === "agent" && approval.requestedById
            ? agentMap.get(approval.requestedById)
            : null;

        return (
          <div
            key={approval.id}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "1rem",
              padding: "1rem 1.25rem",
              borderBottom: i < approvals.length - 1 ? "1px solid #f3f4f6" : "none",
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                <span
                  style={{
                    background: sc.bg,
                    color: sc.text,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.25rem",
                    padding: "0.15rem 0.5rem",
                    borderRadius: 999,
                    fontSize: "0.72rem",
                    fontWeight: 500,
                  }}
                >
                  {sc.icon}
                  {sc.label}
                </span>
                <span
                  style={{
                    background: "#f3f4f6",
                    color: "#6b7280",
                    padding: "0.15rem 0.5rem",
                    borderRadius: 999,
                    fontSize: "0.72rem",
                  }}
                >
                  {approval.type}
                </span>
              </div>
              <div style={{ fontWeight: 600, fontSize: "0.875rem", color: "#111827" }}>
                {approval.title}
              </div>
              {approval.summary && (
                <p
                  style={{
                    color: "#6b7280",
                    fontSize: "0.8rem",
                    margin: "0.25rem 0 0",
                    lineHeight: 1.5,
                  }}
                >
                  {approval.summary}
                </p>
              )}
              <div style={{ marginTop: "0.375rem", fontSize: "0.75rem", color: "#9ca3af" }}>
                Requested by{" "}
                {requester ? (
                  <Link
                    href={`/axarium/${companyId}/agents/${approval.requestedById}`}
                    style={{ color: "#2563eb", textDecoration: "none" }}
                  >
                    {requester.name}
                  </Link>
                ) : (
                  approval.requestedByType
                )}
                {" · "}
                {new Date(approval.createdAt).toLocaleString()}
                {approval.decidedAt && (
                  <>
                    {" · decided "}
                    {new Date(approval.decidedAt).toLocaleString()}
                  </>
                )}
              </div>
            </div>

            {approval.status === "pending" && (
              <ApprovalActions
                companyId={companyId}
                approvalId={approval.id}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function ApprovalActions({
  companyId,
  approvalId,
}: {
  companyId: string;
  approvalId: string;
}) {
  return (
    <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
      <ApproveButton companyId={companyId} approvalId={approvalId} decision="approved" />
      <ApproveButton companyId={companyId} approvalId={approvalId} decision="rejected" />
    </div>
  );
}

// Client component for approve/reject buttons would need "use client".
// For SSR simplicity, use form actions via API links here.
function ApproveButton({
  companyId,
  approvalId,
  decision,
}: {
  companyId: string;
  approvalId: string;
  decision: "approved" | "rejected";
}) {
  const isApprove = decision === "approved";
  return (
    <form
      action={`/api/axarium/companies/${companyId}/approvals/${approvalId}`}
      method="PATCH"
      style={{ display: "inline" }}
    >
      <input type="hidden" name="decision" value={decision} />
      <a
        href={`/axarium/${companyId}/approvals/${approvalId}/decide?decision=${decision}`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.25rem",
          padding: "0.375rem 0.75rem",
          borderRadius: 6,
          fontSize: "0.8rem",
          fontWeight: 500,
          textDecoration: "none",
          background: isApprove ? "#f0fdf4" : "#fef2f2",
          color: isApprove ? "#15803d" : "#b91c1c",
          border: `1px solid ${isApprove ? "#bbf7d0" : "#fecaca"}`,
        }}
      >
        {isApprove ? <CheckCircle size={13} /> : <XCircle size={13} />}
        {isApprove ? "Approve" : "Reject"}
      </a>
    </form>
  );
}
