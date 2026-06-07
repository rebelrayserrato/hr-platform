// Pure unit tests for audience -> Employee filter translation (RAYAAAA-14).
// No database; proves the targeting semantics the DB query relies on.
import { describe, expect, it } from "vitest";

import { assignmentMatchesEmployee, audienceWhere } from "./audience";

describe("audienceWhere", () => {
  it("ALL adds no constraint (matches the whole roster)", () => {
    expect(audienceWhere("ALL", null)).toEqual({});
    // A stray value for ALL is ignored — still no constraint.
    expect(audienceWhere("ALL", "Engineering")).toEqual({});
  });

  it("DEPARTMENT filters on the department field", () => {
    expect(audienceWhere("DEPARTMENT", "Engineering")).toEqual({
      department: "Engineering",
    });
  });

  it("LOCATION filters on the location field", () => {
    expect(audienceWhere("LOCATION", "Berlin")).toEqual({ location: "Berlin" });
  });
});

describe("assignmentMatchesEmployee", () => {
  const eng = { department: "Engineering", location: "Berlin" };

  it("ALL matches every employee", () => {
    expect(assignmentMatchesEmployee({ audienceType: "ALL", audienceValue: null }, eng)).toBe(true);
    expect(
      assignmentMatchesEmployee(
        { audienceType: "ALL", audienceValue: null },
        { department: null, location: null },
      ),
    ).toBe(true);
  });

  it("DEPARTMENT matches only the same department", () => {
    expect(
      assignmentMatchesEmployee({ audienceType: "DEPARTMENT", audienceValue: "Engineering" }, eng),
    ).toBe(true);
    expect(
      assignmentMatchesEmployee({ audienceType: "DEPARTMENT", audienceValue: "Sales" }, eng),
    ).toBe(false);
  });

  it("LOCATION matches only the same location", () => {
    expect(
      assignmentMatchesEmployee({ audienceType: "LOCATION", audienceValue: "Berlin" }, eng),
    ).toBe(true);
    expect(
      assignmentMatchesEmployee({ audienceType: "LOCATION", audienceValue: "Paris" }, eng),
    ).toBe(false);
  });

  it("never matches a null employee field against a targeted value", () => {
    const noDept = { department: null, location: null };
    expect(
      assignmentMatchesEmployee({ audienceType: "DEPARTMENT", audienceValue: "Engineering" }, noDept),
    ).toBe(false);
    expect(
      assignmentMatchesEmployee({ audienceType: "LOCATION", audienceValue: "Berlin" }, noDept),
    ).toBe(false);
  });
});
