import type { OnboardingProgress } from "@/lib/onboarding";

/** Compact completion bar reused across the list and detail views. */
export function ProgressBar({ progress }: { progress: OnboardingProgress }) {
  return (
    <div style={{ display: "grid", gap: "0.25rem", minWidth: 180 }}>
      <div style={{ height: 8, background: "#e5e7eb", borderRadius: 999 }}>
        <div
          style={{
            height: 8,
            width: `${progress.percent}%`,
            background: progress.complete ? "#15803d" : "#2563eb",
            borderRadius: 999,
            transition: "width 150ms",
          }}
        />
      </div>
      <span style={{ fontSize: "0.8rem", color: "#4b5563" }}>
        {progress.completed}/{progress.total} done ({progress.percent}%)
      </span>
    </div>
  );
}
