/**
 * Every result this package returns is frozen, at every level: a valid result and its parts, and an
 * invalid result, its list of issues, and each issue. A caller can share one without a copy, and
 * nothing downstream can change it under anyone else who holds it.
 *
 * Runs through `immutabilityProperty` from `@cosyte/test-utils`, which takes its inputs as text, so
 * each generated value travels as JSON and is read back before it is validated.
 */
import { describe, it } from "vitest";

import { immutabilityProperty } from "@cosyte/test-utils";

import {
  DatePartsError,
  type DateParts,
  type ValidationIssue,
  assertValidParts,
  validateParts,
} from "../../src/index.js";
import { validParts } from "../_helpers/arbitraries.js";

const valid = validParts().map((g) => JSON.stringify(g.parts));
// A month of 13 makes any generated value invalid, whatever else it states.
const invalid = validParts().map((g) => JSON.stringify({ ...g.parts, month: 13 }));

/** The issues `toISO` and friends would throw for a value, through the error they throw. */
function thrownIssues(raw: string): readonly ValidationIssue[] {
  try {
    assertValidParts(JSON.parse(raw));
  } catch (error) {
    if (error instanceof DatePartsError) return error.issues;
  }
  throw new Error("the generated value was valid");
}

describe("every returned result is frozen", () => {
  it("a valid result and its parts", () => {
    immutabilityProperty({
      arbitrary: valid,
      parse: (raw) => validateParts(JSON.parse(raw)),
      mutate: (result) => {
        if (!result.valid) return;
        (result.parts as { year?: number }).year = 1000;
        (result as { precision: string }).precision = "year";
      },
      getSnapshot: (result) => JSON.stringify(result),
    });
  });

  it("the parts assertValidParts returns", () => {
    immutabilityProperty({
      arbitrary: valid,
      parse: (raw): DateParts => assertValidParts(JSON.parse(raw)),
      mutate: (parts) => {
        (parts as { offsetMinutes?: number }).offsetMinutes = 0;
      },
      getSnapshot: (parts) => JSON.stringify(parts),
    });
  });

  it("an invalid result, its issues, and each issue", () => {
    immutabilityProperty({
      arbitrary: invalid,
      parse: (raw) => validateParts(JSON.parse(raw)),
      mutate: (result) => {
        if (result.valid) return;
        (result.issues as ValidationIssue[]).push(result.issues[0] as ValidationIssue);
        (result.issues[0] as { message: string }).message = "";
      },
      getSnapshot: (result) => JSON.stringify(result),
    });
  });

  it("the issues a DatePartsError carries", () => {
    immutabilityProperty({
      arbitrary: invalid,
      parse: thrownIssues,
      mutate: (issues) => {
        (issues as ValidationIssue[]).length = 0;
        (issues[0] as { code: string }).code = "";
      },
      getSnapshot: (issues) => JSON.stringify(issues),
    });
  });
});
