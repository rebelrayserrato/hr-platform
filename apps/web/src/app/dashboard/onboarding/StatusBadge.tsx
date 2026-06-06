import type { OnboardingState } from "@/lib/onboarding";

/** Pill showing derived onboarding state (ONBOARDING until the checklist is 100%). */
export function StatusBadge({ state }: { state: OnboardingState }) {
  const active = state === "ACTIVE";
  return (
    <span
      style={{
        fontSize: "0.72rem",
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.03em",
        padding: "0.15rem 0.5rem",
        borderRadius: 999,
        whiteSpace: "nowrap",
        color: active ? "#166534" : "#92400e",
        background: active ? "#dcfce7" : "#fef3c7",
      }}
    >
      {active ? "Active" : "Onboarding"}
    </span>
  );
}
