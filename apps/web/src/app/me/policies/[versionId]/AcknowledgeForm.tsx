"use client";

import { useActionState } from "react";

import { acknowledgeAction, type AckFormState } from "../actions";

const fieldStyle = { display: "grid", gap: "0.25rem" } as const;

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <span style={{ color: "#b91c1c", fontSize: "0.8rem" }}>{errors[0]}</span>;
}

/**
 * The acknowledgement capture form (RAYAAAA-22): a typed-name affirmation plus a
 * required checkbox. Submitting writes the immutable record server-side, which
 * also captures the server timestamp + IP + user-agent. Deliberately uses no
 * "legally binding" / "certified e-signature" language (CEO guardrail,
 * RAYAAAA-12 #3) — it captures the record without making the claim.
 */
export function AcknowledgeForm({
  versionId,
  defaultName,
}: {
  versionId: string;
  defaultName: string;
}) {
  const [state, formAction, pending] = useActionState<AckFormState, FormData>(
    acknowledgeAction,
    {},
  );

  return (
    <form
      action={formAction}
      style={{
        display: "grid",
        gap: "0.9rem",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: "1.25rem",
      }}
    >
      <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Acknowledge this policy</h2>
      <input type="hidden" name="policyVersionId" value={versionId} />

      <label style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
        <input type="checkbox" name="affirm" value="on" style={{ marginTop: "0.2rem" }} />
        <span>I have read and understood this policy version.</span>
      </label>
      <FieldError errors={state.fieldErrors?.affirm} />

      <label style={fieldStyle}>
        Type your full name to confirm
        <input
          type="text"
          name="typedName"
          defaultValue={defaultName}
          autoComplete="name"
          style={{ padding: "0.5rem" }}
        />
        <FieldError errors={state.fieldErrors?.typedName} />
      </label>

      {state.error ? (
        <p style={{ color: "#b91c1c", margin: 0 }}>{state.error}</p>
      ) : null}
      {state.ok ? (
        <p style={{ color: "#15803d", margin: 0 }}>{state.message}</p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        style={{
          padding: "0.55rem 1rem",
          borderRadius: 6,
          border: "none",
          background: "#1d4ed8",
          color: "white",
          cursor: pending ? "default" : "pointer",
          justifySelf: "start",
        }}
      >
        {pending ? "Recording…" : "Acknowledge"}
      </button>
    </form>
  );
}
