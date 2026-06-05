// Onboarding domain logic. Pure functions only — no I/O — so they are trivial
// to unit-test and reuse on client and server.
import type { OnboardingTask } from "@hr/db";

/**
 * Default checklist seeded for a new hire. Kept intentionally small for v0; a
 * future iteration will make templates org-configurable.
 */
export const DEFAULT_ONBOARDING_TASKS: ReadonlyArray<{
  title: string;
  description: string;
}> = [
  { title: "Sign employment agreement", description: "Countersign and return the offer + employment contract." },
  { title: "Submit tax & banking details", description: "Complete payroll forms and direct-deposit information." },
  { title: "Provision laptop & accounts", description: "IT issues hardware and creates email/SSO accounts." },
  { title: "Complete HR policy training", description: "Read and acknowledge the employee handbook and code of conduct." },
  { title: "Manager 1:1 intro", description: "Kickoff meeting with the hiring manager to set 30/60/90 goals." },
  { title: "Add to team channels", description: "Join the team's chat, calendar, and recurring meetings." },
];

/**
 * Lifecycle status an employee should be in given their checklist progress.
 * Single source of truth for the create→checklist→100%→active flow, so the data
 * layer and tests agree.
 */
export function statusForProgress(
  progress: Pick<OnboardingProgress, "complete">,
): "ACTIVE" | "ONBOARDING" {
  return progress.complete ? "ACTIVE" : "ONBOARDING";
}

export interface OnboardingProgress {
  total: number;
  completed: number;
  /** Whole-number percentage 0–100. 0 when there are no tasks. */
  percent: number;
  complete: boolean;
}

/** Compute completion stats for an employee's checklist. */
export function computeProgress(
  tasks: Pick<OnboardingTask, "status">[],
): OnboardingProgress {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === "DONE").length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, percent, complete: total > 0 && completed === total };
}
