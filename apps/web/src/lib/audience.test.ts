// Pure unit tests for audience -> Employee filter translation (RAYAAAA-14).
// No database; proves the targeting semantics the DB query relies on.
import { describe, expect, it } from "vitest";

import { audienceWhere } from "./audience";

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
