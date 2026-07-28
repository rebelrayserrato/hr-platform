// Wave 1B (RAYAAAA-330) task-behaviour tests: the status machine, the
// cooperative checkout lock, and comment author authorization. Pure-unit —
// driven by a mock `AxDb`, no live Postgres (matches isolation.test.ts).
import { describe, expect, it, vi } from "vitest";

import type { AxDb } from "./client";
import {
  editComment,
  deleteComment,
} from "./comments";
import { ConflictError, ForbiddenError, ValidationError } from "./errors";
import {
  checkinIssue,
  checkoutIssue,
  isValidTransition,
  updateIssue,
} from "./issues";

const COMPANY = "company_A";
const PRINCIPAL = { userId: "user_1" };

function baseDb(overrides: Record<string, unknown> = {}): AxDb {
  return {
    axMembership: { findUnique: vi.fn().mockResolvedValue({ role: "member" }) },
    axAgent: {
      findFirst: vi.fn().mockResolvedValue({ id: "agent_1", companyId: COMPANY }),
    },
    axIssue: {
      findFirst: vi.fn(),
      update: vi.fn().mockImplementation((a: unknown) => Promise.resolve(a)),
      updateMany: vi.fn(),
    },
    axComment: {
      findFirst: vi.fn(),
      update: vi.fn().mockImplementation((a: unknown) => Promise.resolve(a)),
      delete: vi.fn().mockResolvedValue({}),
    },
    ...overrides,
  } as unknown as AxDb;
}

describe("status machine", () => {
  it("accepts the linear happy path and same-status no-ops", () => {
    expect(isValidTransition("backlog", "todo")).toBe(true);
    expect(isValidTransition("todo", "in_progress")).toBe(true);
    expect(isValidTransition("in_progress", "in_review")).toBe(true);
    expect(isValidTransition("in_review", "done")).toBe(true);
    expect(isValidTransition("in_progress", "blocked")).toBe(true);
    expect(isValidTransition("blocked", "in_progress")).toBe(true);
    expect(isValidTransition("todo", "todo")).toBe(true);
  });

  it("allows cancelling from any state but rejects skips/reversals", () => {
    expect(isValidTransition("backlog", "cancelled")).toBe(true);
    expect(isValidTransition("done", "cancelled")).toBe(true);
    expect(isValidTransition("backlog", "in_progress")).toBe(false);
    expect(isValidTransition("todo", "in_review")).toBe(false);
    expect(isValidTransition("done", "todo")).toBe(false);
    expect(isValidTransition("cancelled", "todo")).toBe(false);
  });

  it("updateIssue rejects an invalid transition with 422", async () => {
    const db = baseDb();
    (db.axIssue.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "i1",
      companyId: COMPANY,
      status: "backlog",
    });
    await expect(
      updateIssue(db, COMPANY, "i1", { status: "in_progress" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      updateIssue(db, COMPANY, "i1", { status: "in_progress" }),
    ).rejects.toThrow("Invalid status transition");
    expect(db.axIssue.update).not.toHaveBeenCalled();
  });

  it("updateIssue accepts a valid transition and stamps startedAt", async () => {
    const db = baseDb();
    (db.axIssue.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "i1",
      companyId: COMPANY,
      status: "todo",
    });
    await updateIssue(db, COMPANY, "i1", { status: "in_progress" });
    const arg = (db.axIssue.update as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(arg.data.status).toBe("in_progress");
    expect(arg.data.startedAt).toBeInstanceOf(Date);
  });
});

describe("checkout lock", () => {
  it("claims a free task (atomic conditional update)", async () => {
    const db = baseDb();
    (db.axIssue.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "i1",
      companyId: COMPANY,
      checkedOutByAgentId: null,
    });
    (db.axIssue.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({
      count: 1,
    });
    await checkoutIssue(db, COMPANY, "i1", "agent_1");
    const where = (db.axIssue.updateMany as ReturnType<typeof vi.fn>).mock
      .calls[0]![0].where;
    expect(where.companyId).toBe(COMPANY);
    expect(where.OR).toEqual([
      { checkedOutByAgentId: null },
      { checkedOutByAgentId: "agent_1" },
    ]);
  });

  it("returns 409 when already checked out by another agent", async () => {
    const db = baseDb();
    (db.axIssue.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "i1",
      companyId: COMPANY,
      checkedOutByAgentId: "agent_2",
    });
    (db.axIssue.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({
      count: 0,
    });
    await expect(
      checkoutIssue(db, COMPANY, "i1", "agent_1"),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejects check-in by a non-holding agent (403)", async () => {
    const db = baseDb();
    (db.axIssue.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "i1",
      companyId: COMPANY,
      checkedOutByAgentId: "agent_2",
    });
    await expect(
      checkinIssue(db, COMPANY, "i1", "agent_1"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("allows an operator (no agentId) to force check-in", async () => {
    const db = baseDb();
    (db.axIssue.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "i1",
      companyId: COMPANY,
      checkedOutByAgentId: "agent_2",
    });
    await checkinIssue(db, COMPANY, "i1");
    const arg = (db.axIssue.update as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(arg.data.checkedOutByAgentId).toBeNull();
  });
});

describe("comment author authorization", () => {
  it("lets the author edit their own comment and stamps editedAt", async () => {
    const db = baseDb();
    (db.axComment.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "c1",
      companyId: COMPANY,
      issueId: "i1",
      authorType: "user",
      authorId: "user_1",
    });
    await editComment(db, COMPANY, "i1", "c1", PRINCIPAL, { body: "edited" });
    const arg = (db.axComment.update as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(arg.data.body).toBe("edited");
    expect(arg.data.editedAt).toBeInstanceOf(Date);
  });

  it("forbids editing another user's comment (403)", async () => {
    const db = baseDb();
    (db.axComment.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "c1",
      companyId: COMPANY,
      issueId: "i1",
      authorType: "user",
      authorId: "someone_else",
    });
    await expect(
      editComment(db, COMPANY, "i1", "c1", PRINCIPAL, { body: "x" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      deleteComment(db, COMPANY, "i1", "c1", PRINCIPAL),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
