import { describe, expect, it } from "vitest";

import {
  DEFAULT_ONBOARDING_TASKS,
  computeProgress,
  deriveOnboardingState,
} from "./onboarding";

const tasks = (...statuses: Array<"PENDING" | "DONE">) =>
  statuses.map((status) => ({ status }));

describe("DEFAULT_ONBOARDING_TASKS", () => {
  it("seeds the v0 6-item default checklist", () => {
    expect(DEFAULT_ONBOARDING_TASKS).toHaveLength(6);
  });
});

describe("computeProgress", () => {
  it("returns 0% for an empty checklist (and is not 'complete')", () => {
    expect(computeProgress([])).toEqual({
      total: 0,
      completed: 0,
      percent: 0,
      complete: false,
    });
  });

  it("computes a partial percentage", () => {
    expect(computeProgress(tasks("DONE", "PENDING", "PENDING", "PENDING"))).toMatchObject({
      total: 4,
      completed: 1,
      percent: 25,
      complete: false,
    });
  });

  it("rounds to whole percents", () => {
    expect(computeProgress(tasks("DONE", "PENDING", "PENDING")).percent).toBe(33);
  });

  it("is complete only when every task is done", () => {
    expect(computeProgress(tasks("DONE", "DONE")).complete).toBe(true);
    expect(computeProgress(tasks("DONE", "PENDING")).complete).toBe(false);
  });
});

describe("deriveOnboardingState", () => {
  it("is ACTIVE at 100% and ONBOARDING otherwise", () => {
    expect(deriveOnboardingState(computeProgress(tasks("DONE", "DONE")))).toBe("ACTIVE");
    expect(deriveOnboardingState(computeProgress(tasks("DONE", "PENDING")))).toBe("ONBOARDING");
    // No tasks is not "complete", so never ACTIVE.
    expect(deriveOnboardingState(computeProgress([]))).toBe("ONBOARDING");
  });
});
