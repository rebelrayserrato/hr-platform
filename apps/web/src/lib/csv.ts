// CSV roster import parsing — pure, no I/O, so it is trivially unit-tested and
// shared by the server action and any future API route.
//
// Contract (RAYAAAA-13 acceptance): malformed rows are REPORTED with a line
// number and reason, never silently dropped. The parser returns both the valid
// rows and the errors; the caller decides what to persist.
import { csvEmployeeRowSchema, type CsvEmployeeRow } from "./validation";

export type { CsvEmployeeRow } from "./validation";

export interface CsvParseError {
  /** 1-based line number in the source text (the header is line 1). */
  line: number;
  message: string;
}

export interface CsvParseResult {
  valid: { line: number; data: CsvEmployeeRow }[];
  errors: CsvParseError[];
}

// Header aliases → canonical field. Matching is case-insensitive and ignores
// surrounding whitespace, so "Work Email", "email", "Department" all resolve.
const HEADER_ALIASES: Record<string, keyof CsvEmployeeRow | "name"> = {
  name: "name",
  "full name": "name",
  "first name": "firstName" as never, // handled specially below
  "last name": "lastName" as never,
  email: "workEmail",
  "work email": "workEmail",
  department: "department",
  team: "department",
  location: "location",
  jurisdiction: "jurisdiction",
  region: "jurisdiction",
};

/**
 * Split one CSV line into fields, honouring double-quoted values that may
 * contain commas and escaped quotes (`""`). Minimal RFC-4180 subset — enough
 * for hand- or spreadsheet-exported rosters.
 */
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line.charAt(i);
    if (inQuotes) {
      if (ch === '"') {
        if (line.charAt(i + 1) === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields.map((f) => f.trim());
}

/** Split a single "name" cell into first + last (everything after the first token). */
function splitName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? "", lastName: "" };
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

/**
 * Parse a CSV roster. Expects a header row; recognises `name` (or `first
 * name`/`last name`), `work email`/`email`, and optional `department`,
 * `location`, `jurisdiction`. Returns valid rows and per-row errors.
 */
export function parseEmployeeCsv(text: string): CsvParseResult {
  const result: CsvParseResult = { valid: [], errors: [] };

  const lines = text.split(/\r?\n/);
  // Drop fully-blank trailing/interior lines from consideration but keep line
  // numbers accurate by tracking the original index.
  const headerIndex = lines.findIndex((l) => l.trim() !== "");
  if (headerIndex === -1) {
    result.errors.push({ line: 1, message: "CSV is empty." });
    return result;
  }

  const rawHeaders = splitCsvLine(lines[headerIndex] ?? "").map((h) =>
    h.toLowerCase(),
  );
  const columns = rawHeaders.map((h) => HEADER_ALIASES[h] ?? null);

  const hasName =
    columns.includes("name") ||
    rawHeaders.includes("first name") ||
    rawHeaders.includes("last name");
  const hasEmail = columns.includes("workEmail");
  if (!hasName || !hasEmail) {
    result.errors.push({
      line: headerIndex + 1,
      message:
        "Header must include a name column (`name`, or `first name`/`last name`) and a `work email` column.",
    });
    return result;
  }

  for (let i = headerIndex + 1; i < lines.length; i++) {
    const raw = lines[i] ?? "";
    if (raw.trim() === "") continue; // skip blank lines silently
    const lineNo = i + 1;

    const cells = splitCsvLine(raw);
    const record: Record<string, string> = {};
    rawHeaders.forEach((header, idx) => {
      const value = cells[idx] ?? "";
      if (header === "first name") record.firstName = value;
      else if (header === "last name") record.lastName = value;
      else if (header === "name") {
        const { firstName, lastName } = splitName(value);
        record.firstName = record.firstName || firstName;
        record.lastName = record.lastName || lastName;
      } else {
        const field = HEADER_ALIASES[header];
        if (field) record[field] = value;
      }
    });

    const parsed = csvEmployeeRowSchema.safeParse(record);
    if (!parsed.success) {
      const reason = parsed.error.issues
        .map((iss) => `${iss.path.join(".") || "row"}: ${iss.message}`)
        .join("; ");
      result.errors.push({ line: lineNo, message: reason });
      continue;
    }
    result.valid.push({ line: lineNo, data: parsed.data });
  }

  return result;
}
