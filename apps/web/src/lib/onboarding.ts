// Onboarding domain logic (RAYAAAA-4). Pure functions only — no I/O — so they
// are trivial to unit-test and reuse on client and server.
//
// "Onboarding complete" is DERIVED here from checklist progress; it is not a
// stored Employee field. This keeps onboarding orthogonal to the canonical
// roster's `employmentStatus` (ACTIVE/TERMINATED = employment lifecycle) and
// respects the PII-minimization gate on Employee (RAYAAAA-13).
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

/**
 * Derived onboarding state, shown in the UI. ACTIVE once every checklist item is
 * done (the spec's "flips to active at 100%"); ONBOARDING otherwise. Derived,
 * never stored — see the module note above.
 */
export type OnboardingState = "ONBOARDING" | "ACTIVE";

export function deriveOnboardingState(
  progress: Pick<OnboardingProgress, "complete">,
): OnboardingState {
  return progress.complete ? "ACTIVE" : "ONBOARDING";
}
