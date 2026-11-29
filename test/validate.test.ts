import { sortedCodeSet } from "@cosyte/test-utils";
import { describe, expect, it } from "vitest";

import {
  DATES_ISSUE_CODES,
  DATES_LEGACY_ISSUE_CODES,
  DatePartsError,
  assertValidParts,
  isValidParts,
  precisionOf,
  toISO,
  validateParts,
  type ValidationIssue,
} from "../src/index.js";

function issuesOf(value: unknown): readonly ValidationIssue[] {
  const result = validateParts(value);
  if (result.valid)
    throw new Error(`expected ${JSON.stringify(value)} to be invalid, it was valid`);
  return result.issues;
}

/** The one message for a date that does not exist: the rule, never the day, month or year. */
const NO_SUCH_DATE =
  "day does not exist: it is past the last day of its month in the proleptic Gregorian calendar, in which a leap year adds one day to the second month";

function issueFor(value: unknown, component: string): ValidationIssue {
  const issue = issuesOf(value).find((candidate) => candidate.component === component);
  if (issue === undefined) {
    throw new Error(
      `expected an issue naming "${component}", got ${JSON.stringify(issuesOf(value))}`,
    );
  }
  return issue;
}

// Criterion: a real proleptic Gregorian date is valid; one that does not exist is
// invalid, with a diagnostic naming the offending component and the range or
// calendar rule it broke.
describe("validateParts, real and impossible dates", () => {
  it.each([
    ["a leap day in a leap year", { year: 2024, month: 2, day: 29 }],
    ["a leap day in a 400-year leap year", { year: 2000, month: 2, day: 29 }],
    ["the last day of a common February", { year: 1900, month: 2, day: 28 }],
    ["the first representable date", { year: 1000, month: 1, day: 1 }],
    ["the last representable date", { year: 9999, month: 12, day: 31 }],
    ["a full timestamp", { year: 2023, month: 12, day: 31, hour: 23, minute: 59, second: 59 }],
    [
      "a sub-second timestamp",
      { year: 2023, month: 6, day: 1, hour: 0, minute: 0, second: 0, fraction: 0.5 },
    ],
    ["a year alone", { year: 1988 }],
    ["a year and month", { year: 1988, month: 5 }],
    [
      "an offset with a time of day",
      { year: 1988, month: 5, day: 7, hour: 9, offsetMinutes: -300 },
    ],
  ])("reports %s valid", (_label, parts) => {
    expect(validateParts(parts)).toMatchObject({ valid: true });
  });

  it("rejects month 13, naming the component and its range", () => {
    const issue = issueFor({ year: 1988, month: 13 }, "month");
    expect(issue.code).toBe("DATES_OUT_OF_RANGE");
    expect(issue.message).toContain("month");
    expect(issue.message).toContain("1 to 12");
  });

  it("rejects day 0, naming the component and its range", () => {
    const issue = issueFor({ year: 1988, month: 5, day: 0 }, "day");
    expect(issue.code).toBe("DATES_OUT_OF_RANGE");
    expect(issue.message).toContain("day");
    expect(issue.message).toContain("1 to 31");
  });

  it("rejects 2025-02-29, naming the calendar rule it broke", () => {
    const issue = issueFor({ year: 2025, month: 2, day: 29 }, "day");
    expect(issue.code).toBe("DATES_NO_SUCH_CALENDAR_DATE");
    expect(issue.message).toBe(NO_SUCH_DATE);
  });

  it("rejects hour 24, naming the component and its range", () => {
    const issue = issueFor({ year: 1988, month: 5, day: 7, hour: 24 }, "hour");
    expect(issue.code).toBe("DATES_OUT_OF_RANGE");
    expect(issue.message).toContain("hour");
    expect(issue.message).toContain("0 to 23");
  });

  it("applies the century rule of the proleptic Gregorian calendar", () => {
    expect(validateParts({ year: 1900, month: 2, day: 29 })).toMatchObject({ valid: false });
    expect(validateParts({ year: 2100, month: 2, day: 29 })).toMatchObject({ valid: false });
    expect(validateParts({ year: 2000, month: 2, day: 29 })).toMatchObject({ valid: true });
  });

  it("rejects 2024-02-30, past the leap day of a leap year", () => {
    const issue = issueFor({ year: 2024, month: 2, day: 30 }, "day");
    expect(issue.code).toBe("DATES_NO_SUCH_CALENDAR_DATE");
    expect(issue.message).toBe(NO_SUCH_DATE);
  });

  it("rejects a 31st in a 30-day month", () => {
    const issue = issueFor({ year: 2025, month: 9, day: 31 }, "day");
    expect(issue.code).toBe("DATES_NO_SUCH_CALENDAR_DATE");
    expect(issue.message).toBe(NO_SUCH_DATE);
  });

  it("rejects minute 60 and second 60, naming each range", () => {
    expect(
      issueFor({ year: 2025, month: 1, day: 1, hour: 0, minute: 60 }, "minute").message,
    ).toContain("0 to 59");
    expect(
      issueFor({ year: 2025, month: 1, day: 1, hour: 0, minute: 0, second: 60 }, "second").message,
    ).toContain("0 to 59");
  });

  it("rejects an offsetMinutes outside -1439 to 1439", () => {
    const issue = issueFor(
      { year: 2025, month: 1, day: 1, hour: 0, offsetMinutes: 1440 },
      "offsetMinutes",
    );
    expect(issue.code).toBe("DATES_OUT_OF_RANGE");
    expect(issue.message).toContain("-1439 to 1439");
    expect(issue.message).toContain("1439");
  });

  it("rejects a fraction that is not a share of one second", () => {
    expect(
      issueFor(
        { year: 2025, month: 1, day: 1, hour: 0, minute: 0, second: 0, fraction: 1 },
        "fraction",
      ).code,
    ).toBe("DATES_OUT_OF_RANGE");
    expect(
      issueFor(
        { year: 2025, month: 1, day: 1, hour: 0, minute: 0, second: 0, fraction: -0.5 },
        "fraction",
      ).code,
    ).toBe("DATES_OUT_OF_RANGE");
  });
});

// Criterion: a component present while a more significant one is absent is
// invalid, the diagnostic names the missing component, and nothing is inferred.
describe("validateParts, contiguity", () => {
  it("rejects a day with no month, naming month", () => {
    const issue = issueFor({ year: 1988, day: 7 }, "month");
    expect(issue.code).toBe("DATES_MISSING_COMPONENT");
    expect(issue.message).toContain("month is missing");
  });

  it("rejects a month with no year, naming year", () => {
    const issue = issueFor({ month: 5, day: 7 }, "year");
    expect(issue.code).toBe("DATES_MISSING_COMPONENT");
    expect(issue.message).toContain("year is missing");
  });

  it("rejects a minute with no hour, naming hour", () => {
    const issue = issueFor({ year: 1988, month: 5, day: 7, minute: 45 }, "hour");
    expect(issue.code).toBe("DATES_MISSING_COMPONENT");
    expect(issue.message).toContain("hour is missing");
  });

  it("rejects a fraction with no second, naming second", () => {
    const issue = issueFor(
      { year: 1988, month: 5, day: 7, hour: 1, minute: 2, fraction: 0.5 },
      "second",
    );
    expect(issue.code).toBe("DATES_MISSING_COMPONENT");
  });

  it("rejects an empty object, naming the missing year", () => {
    const issue = issueFor({}, "year");
    expect(issue.code).toBe("DATES_MISSING_COMPONENT");
    expect(issue.message).toContain("at least a year");
  });

  it("rejects an offset with no time of day, because dropping it would be silent", () => {
    const issue = issueFor({ year: 1988, month: 5, day: 7, offsetMinutes: 0 }, "offsetMinutes");
    expect(issue.code).toBe("DATES_OFFSET_WITHOUT_TIME_OF_DAY");
  });

  it("infers nothing: an invalid result carries no parts to read", () => {
    const result = validateParts({ year: 1988, day: 7 });
    expect(result.valid).toBe(false);
    expect(result).not.toHaveProperty("parts");
    expect(result).not.toHaveProperty("precision");
  });

  it("treats an explicit undefined as absent rather than as a gap", () => {
    expect(validateParts({ year: 1988, month: 5, day: undefined })).toMatchObject({
      valid: true,
      precision: "month",
    });
  });
});

// Criterion: a year that is not four digits is invalid, and no code path applies
// a century window or any other two-digit-year interpretation.
describe("validateParts, four-digit years only", () => {
  it("rejects every year below 1000, exhaustively", () => {
    const accepted: number[] = [];
    for (let year = -50; year < 1000; year += 1) {
      const result = validateParts({ year });
      if (result.valid) accepted.push(year);
      else if (
        year >= 0 &&
        !result.issues.some((issue) => issue.code === "DATES_YEAR_NOT_FOUR_DIGITS")
      ) {
        throw new Error(`year ${String(year)} was rejected for the wrong reason`);
      }
    }
    expect(accepted).toEqual([]);
  });

  it("rejects every year above 9999 in the range that could be mistaken for one", () => {
    const accepted: number[] = [];
    for (let year = 10000; year <= 10100; year += 1) {
      if (validateParts({ year }).valid) accepted.push(year);
    }
    expect(accepted).toEqual([]);
  });

  it("names the refusal rather than picking a century", () => {
    const issue = issueFor({ year: 88, month: 5, day: 7 }, "year");
    expect(issue.code).toBe("DATES_YEAR_NOT_FOUR_DIGITS");
    expect(issue.message).toContain("four-digit year in 1000 to 9999");
    expect(issue.message).toContain("never interprets a two-digit year");
    expect(issue.message).not.toContain("1988");
    expect(issue.message).not.toContain("2088");
  });

  it("never widens a two-digit year on any conversion path", () => {
    for (const year of [0, 5, 25, 49, 50, 68, 69, 88, 99]) {
      const parts = { year, month: 5, day: 7 };
      expect(() => toISO(parts)).toThrow(DatePartsError);
      expect(() => precisionOf(parts)).toThrow(DatePartsError);
      expect(validateParts(parts).valid).toBe(false);
    }
  });
});

// Criterion: something that is not a parts object at all is reported invalid with
// a diagnostic, and never raises an unhandled exception.
describe("validateParts, hostile input", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "1988-05-07"],
    ["an empty string", ""],
    ["a number", 19880507],
    ["a boolean", true],
    ["an array", [1988, 5, 7]],
    ["a function", (): void => undefined],
    ["a symbol", Symbol("nope")],
    ["a bigint", 10n],
    ["a Map", new Map()],
    ["a JavaScript Date", new Date(0)],
    ["a NaN year", { year: Number.NaN }],
    ["an Infinity year", { year: Number.POSITIVE_INFINITY }],
    ["a -Infinity year", { year: Number.NEGATIVE_INFINITY }],
    ["a non-integer year", { year: 1988.5 }],
    ["a non-integer month", { year: 1988, month: 5.5 }],
    ["a string month", { year: 1988, month: "05" }],
    ["a null month", { year: 1988, month: null }],
    [
      "a NaN fraction",
      { year: 1988, month: 5, day: 7, hour: 1, minute: 1, second: 1, fraction: Number.NaN },
    ],
  ])("reports %s invalid without throwing", (_label, value) => {
    const result = validateParts(value);
    expect(result.valid).toBe(false);
    if (result.valid) return;
    expect(result.issues.length).toBeGreaterThan(0);
    for (const issue of result.issues) {
      expect(issue.message.length).toBeGreaterThan(0);
      expect(typeof issue.component).toBe("string");
      expect(typeof issue.code).toBe("string");
    }
  });

  it("says what a JavaScript Date is, rather than complaining about a missing year", () => {
    const issue = issueFor(new Date(0), "value");
    expect(issue.code).toBe("DATES_NOT_A_PARTS_OBJECT");
    expect(issue.message).toContain("absolute instant");
  });

  it("rejects a fraction finer than a nanosecond rather than rounding it away", () => {
    const base = { year: 2024, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
    expect(issueFor({ ...base, fraction: 0.1234567891 }, "fraction").code).toBe(
      "DATES_FINER_THAN_NANOSECOND",
    );
    expect(issueFor({ ...base, fraction: 1e-12 }, "fraction").code).toBe(
      "DATES_FINER_THAN_NANOSECOND",
    );
    expect(validateParts({ ...base, fraction: 0.123456789 })).toMatchObject({ valid: true });
  });

  // A fraction just under one second is inside `0 <= fraction < 1` and is still
  // not a sub-second value: its nearest nanosecond is a whole second. Certifying
  // it valid is what let a stated ~0.999999999999s be rendered as 0.1s, so the
  // refusal is asserted here at the validator, where the certificate is issued.
  it("rejects a fraction whose nearest nanosecond is a whole second", () => {
    const base = { year: 1988, month: 5, day: 7, hour: 13, minute: 45, second: 6 };
    for (const fraction of [
      0.999999999999, 0.9999999999999, 0.99999999999999, 0.999999999999999, 0.9999999999999999,
    ]) {
      const issue = issueFor({ ...base, fraction }, "fraction");
      expect(issue.code).toBe("DATES_FINER_THAN_NANOSECOND");
      expect(issue.message).toContain("finer than one nanosecond");
    }
    // The neighbours either side of the refusal both behave.
    expect(validateParts({ ...base, fraction: 0.999999999 })).toMatchObject({ valid: true });
    expect(issueFor({ ...base, fraction: 1 }, "fraction").code).toBe("DATES_OUT_OF_RANGE");
  });

  it("reports every fault, not only the first", () => {
    const issues = issuesOf({ year: 88, month: 13, day: 40, hour: 25 });
    expect(issues.map((issue) => issue.component).sort()).toEqual(["day", "hour", "month", "year"]);
  });

  it("ignores components the contract does not name rather than refusing the value", () => {
    const result = validateParts({ year: 1988, month: 5, day: 7, timezoneName: "CST" });
    expect(result).toMatchObject({ valid: true, precision: "day" });
    if (!result.valid) return;
    expect(Object.keys(result.parts)).toEqual(["year", "month", "day"]);
  });

  // A component can be an accessor and an accessor can throw. The doc comment
  // promises this function never throws for ANY argument, so the promise is held
  // to the letter here rather than only for the argument shapes anyone listed.
  it("reports a component that throws when it is read, rather than raising", () => {
    const throwingYear = {
      get year(): number {
        throw new Error("boom");
      },
    };
    const result = validateParts(throwingYear);
    expect(result.valid).toBe(false);
    if (result.valid) return;
    const issue = result.issues.find((candidate) => candidate.component === "year");
    expect(issue?.code).toBe("DATES_UNREADABLE");
    expect(issue?.message).toContain("threw when accessed");
    expect(issue?.message).toContain("will not guess");
  });

  it("reports a proxy whose every read throws, rather than raising", () => {
    const hostileProxy = new Proxy(
      {},
      {
        get(): never {
          throw new Error("no reads for you");
        },
      },
    );
    expect(() => validateParts(hostileProxy)).not.toThrow();
    expect(validateParts(hostileProxy).valid).toBe(false);
  });

  it("reports a throwing accessor on any component, not only the first", () => {
    for (const name of ["month", "day", "hour", "minute", "second", "fraction", "offsetMinutes"]) {
      const value = Object.defineProperty(
        { year: 1988, month: 5, day: 7, hour: 1, minute: 1, second: 1 },
        name,
        {
          configurable: true,
          enumerable: true,
          get(): never {
            throw new Error(`${name} is a trap`);
          },
        },
      );
      expect(() => validateParts(value)).not.toThrow();
      const result = validateParts(value);
      expect(result.valid).toBe(false);
      if (result.valid) continue;
      expect(result.issues.some((issue) => issue.component === name)).toBe(true);
    }
  });

  // A parser may hand over a class instance whose components are accessors on
  // the prototype. Looking components up by name reads those the same way it
  // reads a plain object literal, which is deliberate: refusing them would make
  // this package unusable with a shape it exists to serve.
  it("reads a component carried on the prototype the same way as an own property", () => {
    class Parts {
      get year(): number {
        return 1988;
      }
      get month(): number {
        return 5;
      }
    }
    expect(validateParts(new Parts())).toMatchObject({ valid: true, precision: "month" });
    expect(validateParts(Object.create({ year: 1988 }) as object)).toMatchObject({
      valid: true,
      precision: "year",
    });
  });
});

describe("validateParts, a component of the wrong type", () => {
  it.each([
    ["an array", [5]],
    ["an object", { value: 5 }],
    ["a function", (): number => 5],
    ["a string", "5"],
    ["a boolean", true],
    ["null", null],
  ])("names %s by its kind, never by its contents", (kind, month) => {
    const issue = issueFor({ year: 1988, month }, "month");
    expect(issue.code).toBe("DATES_NOT_A_NUMBER");
    expect(issue.message).toBe(`month must be a number; received ${kind}`);
  });
});

// Criterion: the boolean and the throwing forms give the same verdict as
// validateParts, so a caller can pick the form that suits it without the answer
// changing.
describe("isValidParts and assertValidParts agree with validateParts", () => {
  it("answers true and false where validateParts answers valid and invalid", () => {
    expect(isValidParts({ year: 2024, month: 2, day: 29 })).toBe(true);
    expect(isValidParts({ year: 2025, month: 2, day: 29 })).toBe(false);
  });

  it("returns the recognised components, and throws the same issues it reports", () => {
    expect(assertValidParts({ year: 1988, month: 5 })).toEqual({ year: 1988, month: 5 });

    const value = { year: 2025, month: 2, day: 29 };
    let thrown: unknown;
    try {
      assertValidParts(value);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DatePartsError);
    expect((thrown as DatePartsError).issues).toEqual(issuesOf(value));
  });
});

describe("validateParts, the parts it returns", () => {
  it("carries every component of a full value, offset last, in the contract's order", () => {
    const value = {
      offsetMinutes: -300,
      fraction: 0.25,
      second: 7,
      minute: 5,
      hour: 8,
      day: 9,
      month: 3,
      year: 2026,
    };
    const result = validateParts(value);
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(Object.keys(result.parts)).toEqual([
      "year",
      "month",
      "day",
      "hour",
      "minute",
      "second",
      "fraction",
      "offsetMinutes",
    ]);
    expect(result.parts).toEqual(value);
    expect(result.parts).not.toBe(value);
  });
});

describe("the issue codes", () => {
  it("are the reviewed set, each key equal to its value", () => {
    // A change here is a change to the public API: adding a code needs nothing from a caller,
    // renaming or removing one does.
    expect(sortedCodeSet(DATES_ISSUE_CODES)).toMatchInlineSnapshot(`
      [
        "DATES_FINER_THAN_NANOSECOND",
        "DATES_MISSING_COMPONENT",
        "DATES_NOT_AN_INTEGER",
        "DATES_NOT_A_NUMBER",
        "DATES_NOT_A_PARTS_OBJECT",
        "DATES_NOT_FINITE",
        "DATES_NO_SUCH_CALENDAR_DATE",
        "DATES_OFFSET_WITHOUT_TIME_OF_DAY",
        "DATES_OUT_OF_RANGE",
        "DATES_UNREADABLE",
        "DATES_YEAR_NOT_FOUR_DIGITS",
      ]
    `);
    for (const [key, value] of Object.entries(DATES_ISSUE_CODES)) expect(value).toBe(key);
  });

  it("map each former kebab-case value to the code that replaced it, one to one", () => {
    expect(DATES_LEGACY_ISSUE_CODES).toMatchInlineSnapshot(`
      {
        "finer-than-nanosecond": "DATES_FINER_THAN_NANOSECOND",
        "missing-component": "DATES_MISSING_COMPONENT",
        "no-such-calendar-date": "DATES_NO_SUCH_CALENDAR_DATE",
        "not-a-number": "DATES_NOT_A_NUMBER",
        "not-a-parts-object": "DATES_NOT_A_PARTS_OBJECT",
        "not-an-integer": "DATES_NOT_AN_INTEGER",
        "not-finite": "DATES_NOT_FINITE",
        "offset-without-time-of-day": "DATES_OFFSET_WITHOUT_TIME_OF_DAY",
        "out-of-range": "DATES_OUT_OF_RANGE",
        "unreadable": "DATES_UNREADABLE",
        "year-not-four-digits": "DATES_YEAR_NOT_FOUR_DIGITS",
      }
    `);
    const replaced = Object.values(DATES_LEGACY_ISSUE_CODES);
    expect([...replaced].sort()).toEqual(sortedCodeSet(DATES_ISSUE_CODES));
    for (const [old, code] of Object.entries(DATES_LEGACY_ISSUE_CODES)) {
      expect(code).toBe(`DATES_${old.toUpperCase().replaceAll("-", "_")}`);
    }
  });

  it("are what validation emits", () => {
    expect(issueFor({ year: 2025, month: 2, day: 29 }, "day").code).toBe(
      DATES_ISSUE_CODES.DATES_NO_SUCH_CALENDAR_DATE,
    );
    expect(issueFor({ year: 2025, month: 13 }, "month").code).toBe(
      DATES_ISSUE_CODES.DATES_OUT_OF_RANGE,
    );
  });
});
