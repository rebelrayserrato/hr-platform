"use client";

import { useActionState } from "react";

import { addEmployeeAction, type AddEmployeeState } from "./actions";

const initialState: AddEmployeeState = {};

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <span style={{ color: "#b91c1c", fontSize: "0.8rem" }}>{errors[0]}</span>;
}

export function AddEmployeeForm() {
  const [state, formAction, pending] = useActionState(addEmployeeAction, initialState);

  return (
    <form action={formAction} style={{ display: "grid", gap: "0.75rem", maxWidth: 480 }}>
      <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Add a new hire</h2>

      <label style={{ display: "grid", gap: "0.25rem" }}>
        First name
        <input name="firstName" required />
        <FieldError errors={state.fieldErrors?.firstName} />
      </label>

      <label style={{ display: "grid", gap: "0.25rem" }}>
        Last name
        <input name="lastName" required />
        <FieldError errors={state.fieldErrors?.lastName} />
      </label>

      <label style={{ display: "grid", gap: "0.25rem" }}>
        Work email
        <input name="workEmail" type="email" required />
        <FieldError errors={state.fieldErrors?.workEmail} />
      </label>

      <label style={{ display: "grid", gap: "0.25rem" }}>
        Title (optional)
        <input name="title" />
      </label>

      <label style={{ display: "grid", gap: "0.25rem" }}>
        Start date (optional)
        <input name="startDate" type="date" />
        <FieldError errors={state.fieldErrors?.startDate} />
      </label>

      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Adding…" : "Add new hire"}
      </button>

      {state.error ? <p style={{ color: "#b91c1c", margin: 0 }}>{state.error}</p> : null}
      {state.ok ? <p style={{ color: "#15803d", margin: 0 }}>New hire added with a default onboarding checklist.</p> : null}
    </form>
  );
}
