"use client";

import { useActionState } from "react";

import type { Employee } from "@hr/db";

import { editEmployeeAction, type FormState } from "../../actions";

const fieldStyle = { display: "grid", gap: "0.25rem" } as const;

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <span style={{ color: "#b91c1c", fontSize: "0.8rem" }}>{errors[0]}</span>;
}

export function EditEmployeeForm({ employee }: { employee: Employee }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    editEmployeeAction,
    {},
  );
  return (
    <form action={action} style={{ display: "grid", gap: "0.6rem", maxWidth: 460 }}>
      <input type="hidden" name="employeeId" value={employee.id} />
      <label style={fieldStyle}>
        First name
        <input name="firstName" defaultValue={employee.firstName} required />
        <FieldError errors={state.fieldErrors?.firstName} />
      </label>
      <label style={fieldStyle}>
        Last name
        <input name="lastName" defaultValue={employee.lastName} required />
        <FieldError errors={state.fieldErrors?.lastName} />
      </label>
      <label style={fieldStyle}>
        Work email
        <input name="workEmail" type="email" defaultValue={employee.workEmail} required />
        <FieldError errors={state.fieldErrors?.workEmail} />
      </label>
      <label style={fieldStyle}>
        Department
        <input name="department" defaultValue={employee.department ?? ""} />
      </label>
      <label style={fieldStyle}>
        Location
        <input name="location" defaultValue={employee.location ?? ""} />
      </label>
      <label style={fieldStyle}>
        Jurisdiction
        <input name="jurisdiction" defaultValue={employee.jurisdiction ?? ""} />
      </label>
      <label style={fieldStyle}>
        Employment status
        <select name="employmentStatus" defaultValue={employee.employmentStatus}>
          <option value="ACTIVE">Active</option>
          <option value="TERMINATED">Terminated</option>
        </select>
      </label>
      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Saving…" : "Save changes"}
      </button>
      {state.error ? <p style={{ color: "#b91c1c", margin: 0 }}>{state.error}</p> : null}
      {state.ok ? <p style={{ color: "#15803d", margin: 0 }}>{state.message}</p> : null}
    </form>
  );
}
