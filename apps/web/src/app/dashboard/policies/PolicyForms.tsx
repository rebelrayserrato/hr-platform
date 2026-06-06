"use client";

import { useActionState, useState } from "react";

import {
  createPolicyAction,
  publishVersionAction,
  targetAudienceAction,
  type FormState,
} from "./actions";

const fieldStyle = { display: "grid", gap: "0.25rem" } as const;

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <span style={{ color: "#b91c1c", fontSize: "0.8rem" }}>{errors[0]}</span>;
}

function Status({ state }: { state: FormState }) {
  if (state.error) return <p style={{ color: "#b91c1c", margin: 0 }}>{state.error}</p>;
  if (state.ok) return <p style={{ color: "#15803d", margin: 0 }}>{state.message}</p>;
  return null;
}

// Shared content channel: rich-text body OR a PDF upload, toggled by contentType.
function VersionContentFields({ state }: { state: FormState }) {
  const [contentType, setContentType] = useState<"RICH_TEXT" | "PDF">("RICH_TEXT");
  return (
    <>
      <label style={fieldStyle}>
        Content type
        <select
          name="contentType"
          value={contentType}
          onChange={(e) => setContentType(e.target.value as "RICH_TEXT" | "PDF")}
        >
          <option value="RICH_TEXT">Rich text</option>
          <option value="PDF">PDF upload</option>
        </select>
      </label>
      {contentType === "RICH_TEXT" ? (
        <label style={fieldStyle}>
          Policy text
          <textarea name="body" rows={6} style={{ padding: "0.5rem" }} />
          <FieldError errors={state.fieldErrors?.body} />
        </label>
      ) : (
        <label style={fieldStyle}>
          PDF file
          <input type="file" name="pdf" accept="application/pdf" />
          <FieldError errors={state.fieldErrors?.pdf} />
        </label>
      )}
      <label style={fieldStyle}>
        Effective date
        <input type="date" name="effectiveDate" required />
        <FieldError errors={state.fieldErrors?.effectiveDate} />
      </label>
    </>
  );
}

export function CreatePolicyForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    createPolicyAction,
    {},
  );
  return (
    <form action={action} style={{ display: "grid", gap: "0.6rem", maxWidth: 520 }}>
      <h3 style={{ margin: 0 }}>Create a policy</h3>
      <p style={{ margin: 0, color: "#6b7280", fontSize: "0.85rem" }}>
        Creating a policy publishes its first version (v1).
      </p>
      <label style={fieldStyle}>
        Policy name
        <input name="name" required />
        <FieldError errors={state.fieldErrors?.name} />
      </label>
      <VersionContentFields state={state} />
      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Publishing…" : "Create & publish v1"}
      </button>
      <Status state={state} />
    </form>
  );
}

export function PublishVersionForm({ policyId }: { policyId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    publishVersionAction,
    {},
  );
  return (
    <form action={action} style={{ display: "grid", gap: "0.6rem", maxWidth: 520 }}>
      <h3 style={{ margin: 0 }}>Publish a new version</h3>
      <p style={{ margin: 0, color: "#6b7280", fontSize: "0.85rem" }}>
        Publishing creates the next version. Existing versions never change.
      </p>
      <input type="hidden" name="policyId" value={policyId} />
      <VersionContentFields state={state} />
      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Publishing…" : "Publish new version"}
      </button>
      <Status state={state} />
    </form>
  );
}

export function TargetAudienceForm({
  policyId,
  versions,
}: {
  policyId: string;
  versions: { id: string; versionNumber: number }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    targetAudienceAction,
    {},
  );
  const [audienceType, setAudienceType] = useState<"ALL" | "DEPARTMENT" | "LOCATION">(
    "ALL",
  );
  return (
    <form action={action} style={{ display: "grid", gap: "0.6rem", maxWidth: 520 }}>
      <h3 style={{ margin: 0 }}>Target an audience</h3>
      <input type="hidden" name="policyId" value={policyId} />
      <label style={fieldStyle}>
        Version
        <select name="versionId" required>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              v{v.versionNumber}
            </option>
          ))}
        </select>
      </label>
      <label style={fieldStyle}>
        Audience
        <select
          name="audienceType"
          value={audienceType}
          onChange={(e) =>
            setAudienceType(e.target.value as "ALL" | "DEPARTMENT" | "LOCATION")
          }
        >
          <option value="ALL">All employees</option>
          <option value="DEPARTMENT">By department</option>
          <option value="LOCATION">By location</option>
        </select>
      </label>
      {audienceType !== "ALL" ? (
        <label style={fieldStyle}>
          {audienceType === "DEPARTMENT" ? "Department" : "Location"}
          <input name="audienceValue" required />
          <FieldError errors={state.fieldErrors?.audienceValue} />
        </label>
      ) : null}
      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Targeting…" : "Target audience"}
      </button>
      <Status state={state} />
    </form>
  );
}
