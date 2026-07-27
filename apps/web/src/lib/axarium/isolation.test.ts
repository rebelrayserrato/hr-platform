// Multi-company isolation tests for the Axarium services (parent spec rule 9).
//
// These run in the apps/web pure-unit vitest project (no live Postgres). We
// drive the services with a mock `AxDb` that (a) records the `where` clauses so
// we can prove every read/write is company-filtered, and (b) lets us simulate a
// row that exists only under a DIFFERENT company so we can prove cross-company
// references are rejected.
import { describe, expect, it, vi } from "vitest";

import { updateAgent } from "./agents";
import {
  assertSameCompany,
  requireAgentInCompany,
  requireCompanyAccess,
} from "./authz";
import type { AxDb } from "./client";
import { ForbiddenError, ValidationError } from "./errors";
import { createIssue, listIssues } from "./issues";

const COMPANY = "company_A";
const OTHER = "company_B";
const PRINCIPAL = { userId: "user_1" };

/** A configurable mock of the Prisma surface the services use. */
function makeDb(overrides: Partial<Record<string, unknown>> = {}) {
  const calls: Record<string, unknown[]> = {};
  const record =
    (name: string, impl: (args: unknown) => unknown) => (args: unknown) => {
      (calls[name] ??= []).push(args);
      return Promise.resolve(impl(args));
    };

  const db = {
    axMembership: {
      findUnique: record("membership.findUnique", () => null),
    },
    axAgent: {
      findFirst: record("agent.findFirst", () => null),
      findMany: record("agent.findMany", () => []),
      create: record("agent.create", (a) => a),
      update: record("agent.update", (a) => a),
    },
    axIssue: {
      findFirst: record("issue.findFirst", () => null),
      findMany: record("issue.findMany", () => []),
      create: record("issue.create", (a) => a),
      update: record("issue.update", (a) => a),
    },
    axComment: {
      findMany: record("comment.findMany", () => []),
      create: record("comment.create", (a) => a),
    },
    axCompany: {
      update: record("company.update", () => ({
        issuePrefix: "AXR",
        issueSeq: 1,
      })),
    },
    // Run the callback against the same mock (transactions are transparent here).
    $transaction: (fn: (tx: unknown) => unknown) => Promise.resolve(fn(db)),
    ...overrides,
  } as unknown as AxDb & { __calls: Record<string, unknown[]> };
  (db as unknown as { __calls: Record<string, unknown[]> }).__calls = calls;
  return db;
}

function callsOf(db: AxDb) {
  return (db as unknown as { __calls: Record<string, unknown[]> }).__calls;
}

describe("company access control", () => {
  it("rejects a principal that is not a member of the company (403)", async () => {
    const db = makeDb(); // membership.findUnique -> null
    await expect(
      requireCompanyAccess(db, COMPANY, PRINCIPAL),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("scopes the membership lookup to companyId + userId", async () => {
    const db = makeDb({
      axMembership: { findUnique: vi.fn().mockResolvedValue({ role: "member" }) },
    });
    await requireCompanyAccess(db, COMPANY, PRINCIPAL);
    expect(db.axMembership.findUnique).toHaveBeenCalledWith({
      where: { companyId_userId: { companyId: COMPANY, userId: "user_1" } },
    });
  });
});

describe("cross-company reference rejection (spec rule 9)", () => {
  it("rejects an assignee that belongs to another company when creating an issue", async () => {
    // The company-filtered lookup returns null because the agent only exists
    // under OTHER — so a reference to it cannot resolve within COMPANY.
    const db = makeDb();
    await expect(
      createIssue(db, COMPANY, PRINCIPAL, {
        title: "Do the thing",
        assigneeAgentId: "agent_in_B",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    // Prove the reference lookup was company-filtered.
    const lookup = callsOf(db)["agent.findFirst"]![0] as {
      where: { id: string; companyId: string };
    };
    expect(lookup.where).toEqual({ id: "agent_in_B", companyId: COMPANY });
    // And that we never reached the create with a foreign reference.
    expect(callsOf(db)["issue.create"]).toBeUndefined();
  });

  it("assertSameCompany raises 403 for an entity from another company", () => {
    expect(() =>
      assertSameCompany({ companyId: OTHER }, COMPANY, "assignee"),
    ).toThrow(ForbiddenError);
  });

  it("requireAgentInCompany passes only when the agent is in the company", async () => {
    const db = makeDb({
      axAgent: {
        findFirst: vi.fn().mockResolvedValue({ id: "a1", companyId: COMPANY }),
      },
    });
    await expect(
      requireAgentInCompany(db, COMPANY, "a1"),
    ).resolves.toMatchObject({ companyId: COMPANY });
    expect(db.axAgent.findFirst).toHaveBeenCalledWith({
      where: { id: "a1", companyId: COMPANY },
    });
  });
});

describe("persistence-layer company filtering", () => {
  it("listIssues always filters by companyId", async () => {
    const db = makeDb();
    await listIssues(db, COMPANY, { status: "todo" });
    const arg = callsOf(db)["issue.findMany"]![0] as {
      where: { companyId: string; status?: string };
    };
    expect(arg.where.companyId).toBe(COMPANY);
    expect(arg.where.status).toBe("todo");
  });

  it("createIssue mints an identifier and writes companyId", async () => {
    const db = makeDb({
      axAgent: {
        findFirst: vi.fn().mockResolvedValue({ id: "a1", companyId: COMPANY }),
      },
    });
    await createIssue(db, COMPANY, PRINCIPAL, {
      title: "Ship it",
      assigneeAgentId: "a1",
    });
    const created = callsOf(db)["issue.create"]![0] as {
      data: { companyId: string; identifier: string; creatorId: string };
    };
    expect(created.data.companyId).toBe(COMPANY);
    expect(created.data.identifier).toBe("AXR-1");
    expect(created.data.creatorId).toBe("user_1");
  });
});

describe("reporting-line cycle prevention (spec rule 7)", () => {
  it("rejects making an agent its own manager", async () => {
    const db = makeDb({
      axAgent: {
        findFirst: vi.fn().mockResolvedValue({ id: "a1", companyId: COMPANY }),
        update: vi.fn(),
      },
    });
    await expect(
      updateAgent(db, COMPANY, "a1", { managerAgentId: "a1" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects a manager change that would create a cycle (a1 -> a2 -> a1)", async () => {
    // a1's proposed manager is a2, but a2 already reports (transitively) to a1.
    const chain: Record<string, { id: string; companyId: string; managerAgentId: string | null }> = {
      a1: { id: "a1", companyId: COMPANY, managerAgentId: null },
      a2: { id: "a2", companyId: COMPANY, managerAgentId: "a1" },
    };
    const db = makeDb({
      axAgent: {
        findFirst: vi.fn().mockImplementation(({ where }: { where: { id: string; companyId: string } }) =>
          Promise.resolve(
            where.companyId === COMPANY ? (chain[where.id] ?? null) : null,
          ),
        ),
        update: vi.fn(),
      },
    });
    await expect(
      updateAgent(db, COMPANY, "a1", { managerAgentId: "a2" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
