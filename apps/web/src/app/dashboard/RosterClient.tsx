"use client";

import { useActionState } from "react";

import {
  addEmployeeAction,
  importCsvAction,
  type FormState,
  type ImportState,
} from "./actions";

const fieldStyle = { display: "grid", gap: "0.25rem" } as const;

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <span style={{ color: "#b91c1c", fontSize: "0.8rem" }}>{errors[0]}</span>;
}

export function AddEmployeeForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    addEmployeeAction,
    {},
  );
  return (
    <form action={action} style={{ display: "grid", gap: "0.6rem", maxWidth: 460 }}>
      <h3 style={{ margin: 0 }}>Add an employee</h3>
      <label style={fieldStyle}>
        First name
        <input name="firstName" required />
        <FieldError errors={state.fieldErrors?.firstName} />
      </label>
      <label style={fieldStyle}>
        Last name
        <input name="lastName" required />
        <FieldError errors={state.fieldErrors?.lastName} />
      </label>
      <label style={fieldStyle}>
        Work email
        <input name="workEmail" type="email" required />
        <FieldError errors={state.fieldErrors?.workEmail} />
      </label>
      <label style={fieldStyle}>
        Department (optional)
        <input name="department" />
      </label>
      <label style={fieldStyle}>
        Location (optional)
        <input name="location" />
      </label>
      <label style={fieldStyle}>
        Jurisdiction (optional)
        <input name="jurisdiction" />
      </label>
      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Adding…" : "Add employee"}
      </button>
      {state.error ? <p style={{ color: "#b91c1c", margin: 0 }}>{state.error}</p> : null}
      {state.ok ? <p style={{ color: "#15803d", margin: 0 }}>{state.message}</p> : null}
    </form>
  );
}

export function CsvImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(
    importCsvAction,
    {},
  );
  return (
    <form action={action} style={{ display: "grid", gap: "0.6rem", maxWidth: 620 }}>
      <h3 style={{ margin: 0 }}>Import a CSV</h3>
      <p style={{ margin: 0, color: "#6b7280", fontSize: "0.85rem" }}>
        Header row required: <code>name, work email, department, location, jurisdiction</code>.
        Only <code>name</code> and <code>work email</code> are mandatory.
      </p>
      <textarea
        name="csv"
        rows={6}
        placeholder={"name,work email,department\nAda Lovelace,ada@acme.test,Engineering"}
        style={{ fontFamily: "monospace", padding: "0.5rem" }}
      />
      <button type="submit" disabled={pending} style={{ justifySelf: "start", padding: "0.5rem 1rem" }}>
        {pending ? "Importing…" : "Import"}
      </button>
      {state.error ? <p style={{ color: "#b91c1c", margin: 0 }}>{state.error}</p> : null}
      {state.ran ? (
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "0.75rem 1rem" }}>
          <p style={{ margin: "0 0 0.5rem" }}>
            <strong>{state.created}</strong> imported.
          </p>
          {state.rowErrors && state.rowErrors.length > 0 ? (
            <div>
              <strong style={{ color: "#b45309" }}>
                {state.rowErrors.length} malformed row(s) — not imported:
              </strong>
              <ul style={{ margin: "0.25rem 0 0.5rem" }}>
                {state.rowErrors.map((e) => (
                  <li key={e.line} style={{ fontSize: "0.85rem" }}>
                    Line {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {state.skipped && state.skipped.length > 0 ? (
            <div>
              <strong style={{ color: "#6b7280" }}>
                {state.skipped.length} skipped (duplicates):
              </strong>
              <ul style={{ margin: "0.25rem 0 0" }}>
                {state.skipped.map((s) => (
                  <li key={s.workEmail} style={{ fontSize: "0.85rem" }}>
                    {s.workEmail} — {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
