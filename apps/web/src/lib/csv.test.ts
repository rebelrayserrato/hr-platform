import { describe, expect, it } from "vitest";

import { parseEmployeeCsv } from "./csv";

describe("parseEmployeeCsv", () => {
  it("parses a well-formed roster with optional columns", () => {
    const csv = [
      "name,work email,department,location,jurisdiction",
      "Ada Lovelace,ada@acme.test,Engineering,London,UK",
      "Grace Hopper,grace@acme.test,,,",
    ].join("\n");

    const { valid, errors } = parseEmployeeCsv(csv);
    expect(errors).toHaveLength(0);
    expect(valid).toHaveLength(2);
    expect(valid[0]!.data).toMatchObject({
      firstName: "Ada",
      lastName: "Lovelace",
      workEmail: "ada@acme.test",
      department: "Engineering",
      jurisdiction: "UK",
    });
    // Empty optionals become undefined, not "".
    expect(valid[1]!.data.department).toBeUndefined();
  });

  it("reports malformed rows with line numbers instead of dropping them", () => {
    const csv = [
      "name,work email",
      "Valid Person,valid@acme.test",
      "No Email Person,", // missing email
      ",missing-name@acme.test", // missing name
      "Bad Email,not-an-email",
    ].join("\n");

    const { valid, errors } = parseEmployeeCsv(csv);
    expect(valid).toHaveLength(1);
    expect(valid[0]!.data.workEmail).toBe("valid@acme.test");

    // Three malformed rows, each reported with its source line number.
    expect(errors).toHaveLength(3);
    expect(errors.map((e) => e.line).sort()).toEqual([3, 4, 5]);
    expect(errors.every((e) => e.message.length > 0)).toBe(true);
  });

  it("supports first name / last name columns and quoted commas", () => {
    const csv = [
      "first name,last name,work email,department",
      'Jane,"Doe, Jr.",jane@acme.test,"People, Ops"',
    ].join("\n");

    const { valid, errors } = parseEmployeeCsv(csv);
    expect(errors).toHaveLength(0);
    expect(valid[0]!.data).toMatchObject({
      firstName: "Jane",
      lastName: "Doe, Jr.",
      department: "People, Ops",
    });
  });

  it("lowercases and trims the work email", () => {
    const csv = "name,work email\nSam Smith,  SAM@Acme.TEST  ";
    const { valid } = parseEmployeeCsv(csv);
    expect(valid[0]!.data.workEmail).toBe("sam@acme.test");
  });

  it("rejects a CSV whose header lacks required columns", () => {
    const { valid, errors } = parseEmployeeCsv("nickname,phone\nfoo,bar");
    expect(valid).toHaveLength(0);
    expect(errors[0]!.message).toMatch(/name/i);
  });

  it("reports an empty file rather than throwing", () => {
    const { valid, errors } = parseEmployeeCsv("   \n  ");
    expect(valid).toHaveLength(0);
    expect(errors).toHaveLength(1);
  });

  it("skips blank interior lines silently", () => {
    const csv = "name,work email\nAda Lovelace,ada@acme.test\n\n\n";
    const { valid, errors } = parseEmployeeCsv(csv);
    expect(valid).toHaveLength(1);
    expect(errors).toHaveLength(0);
  });
});
