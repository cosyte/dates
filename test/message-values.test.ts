/**
 * No message quotes a value it was handed.
 *
 * A date of birth, an admission time and a result time are patient data, and a message travels to
 * logs and error reporters that were never meant to hold any. So a message names the component at
 * fault, the code's rule, the range the contract gives the component, and a zone the caller chose,
 * and never what the value said. Each case below plants components whose digits appear nowhere in
 * the rule text, so a message that echoes any of them is caught.
 */

import { assertNoDiagnosticPhiLeak } from "@cosyte/test-utils";
import { describe, expect, it } from "vitest";

import {
  AmbiguousLocalTimeError,
  DatePartsError,
  assertValidParts,
  toInstant,
  toISO,
  validateParts,
  ZoneOptionError,
  type IssueCode,
} from "../src/index.js";

/** Every message a value produced: the issues of a validation, and the error a conversion threw. */
function messagesFor(value: unknown, run: () => unknown): string[] {
  const out: string[] = [];
  const result = validateParts(value);
  if (!result.valid) out.push(...result.issues.map((issue) => issue.message));
  try {
    run();
  } catch (error) {
    out.push((error as Error).message);
  }
  return out;
}

/** The codes a value produced, for the case's check that it reached the branch it names. */
function codesFor(value: unknown): IssueCode[] {
  const result = validateParts(value);
  return result.valid ? [] : result.issues.map((issue) => issue.code);
}

const cases: readonly {
  readonly name: string;
  readonly value: unknown;
  readonly code: IssueCode;
  readonly planted: readonly string[];
}[] = [
  {
    name: "a month out of range",
    value: { year: 1987, month: 77 },
    code: "DATES_OUT_OF_RANGE",
    planted: ["1987", "77"],
  },
  {
    name: "a day out of range",
    value: { year: 1987, month: 6, day: 83 },
    code: "DATES_OUT_OF_RANGE",
    planted: ["83"],
  },
  {
    name: "an hour out of range",
    value: { year: 1987, month: 6, day: 4, hour: 47 },
    code: "DATES_OUT_OF_RANGE",
    planted: ["47"],
  },
  {
    name: "an offset out of range",
    value: { year: 1987, month: 6, day: 4, hour: 8, offsetMinutes: 4567 },
    code: "DATES_OUT_OF_RANGE",
    planted: ["4567"],
  },
  {
    name: "a year that is not four digits",
    value: { year: 87 },
    code: "DATES_YEAR_NOT_FOUR_DIGITS",
    planted: ["87"],
  },
  {
    name: "a five-digit year",
    value: { year: 76543 },
    code: "DATES_YEAR_NOT_FOUR_DIGITS",
    planted: ["76543"],
  },
  {
    name: "a month that is not whole",
    value: { year: 1987, month: 6.375 },
    code: "DATES_NOT_AN_INTEGER",
    planted: ["6.375", "375"],
  },
  {
    name: "a month that is not a number",
    value: { year: 1987, month: true },
    code: "DATES_NOT_A_NUMBER",
    planted: ["true"],
  },
  {
    name: "a fraction out of range",
    value: { year: 1987, month: 6, day: 4, hour: 8, minute: 3, second: 9, fraction: 1.375 },
    code: "DATES_OUT_OF_RANGE",
    planted: ["1.375", "375"],
  },
  {
    name: "a fraction finer than a nanosecond",
    value: {
      year: 1987,
      month: 6,
      day: 4,
      hour: 8,
      minute: 3,
      second: 9,
      fraction: 0.3846153846153846,
    },
    code: "DATES_FINER_THAN_NANOSECOND",
    planted: ["3846"],
  },
  {
    name: "a day the month does not have",
    value: { year: 1987, month: 4, day: 31 },
    code: "DATES_NO_SUCH_CALENDAR_DATE",
    planted: ["1987", "April", "31", "30 days"],
  },
  {
    name: "a leap day in a common year",
    value: { year: 1987, month: 2, day: 29 },
    code: "DATES_NO_SUCH_CALENDAR_DATE",
    planted: ["1987", "February", "29", "28 days"],
  },
  {
    name: "a number in place of the parts",
    value: 19870604,
    code: "DATES_NOT_A_PARTS_OBJECT",
    planted: ["19870604"],
  },
  {
    name: "a boolean in place of the parts",
    value: false,
    code: "DATES_NOT_A_PARTS_OBJECT",
    planted: ["false"],
  },
];

describe("no message quotes a value it was handed", () => {
  for (const testCase of cases) {
    it(`${testCase.name}: names the rule, not the value`, () => {
      expect(codesFor(testCase.value)).toContain(testCase.code);
      const messages = messagesFor(testCase.value, () => assertValidParts(testCase.value));
      expect(messages.length).toBeGreaterThan(0);
      for (const message of messages) {
        for (const planted of testCase.planted) expect(message).not.toContain(planted);
      }
    });
  }

  it("a DatePartsError message joins the issue messages and adds no value", () => {
    const value = { year: 1987, month: 4, day: 31 };
    let thrown: unknown;
    try {
      toISO(value);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DatePartsError);
    for (const planted of ["1987", "April", "31"]) {
      expect((thrown as Error).message).not.toContain(planted);
    }
  });

  it("a local time a transition skips or repeats is refused without the local time", () => {
    const skipped = { year: 2026, month: 3, day: 8, hour: 2, minute: 37 };
    const repeated = { year: 2026, month: 11, day: 1, hour: 1, minute: 37 };
    for (const value of [skipped, repeated]) {
      let thrown: unknown;
      try {
        toInstant(value, { timeZone: "America/New_York" });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(AmbiguousLocalTimeError);
      const message = (thrown as Error).message;
      // The zone is the caller's own option, so it may be named.
      expect(message).toContain("America/New_York");
      for (const planted of ["2026", "02:37", "01:37", ":37"])
        expect(message).not.toContain(planted);
    }
  });

  it("an offset option out of range is refused without its value", () => {
    let thrown: unknown;
    try {
      toInstant({ year: 1987, month: 6, day: 4, hour: 8 }, { offsetMinutes: 4567 });
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error).message).toContain("-1439 to 1439");
    expect((thrown as Error).message).not.toContain("4567");
  });

  describe("an unknown timeZone option", () => {
    const local = { year: 1987, month: 6, day: 4, hour: 8 };
    const refusal = (timeZone: unknown): string => {
      // A caller without types can pass anything, so the option is handed over as it is.
      const options = { timeZone: timeZone as string };
      let thrown: unknown;
      try {
        toInstant(local, options);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ZoneOptionError);
      return (thrown as Error).message;
    };

    it("is named when it is printable text of at most 64 characters", () => {
      const longest = `Mars/${"Q".repeat(59)}`;
      expect(longest).toHaveLength(64);
      expect(refusal(longest)).toContain(JSON.stringify(longest));
      expect(refusal("America/Chicago ")).toContain('"America/Chicago "');
      expect(refusal("")).toContain('unknown time zone ""');
    });

    it("is withheld whole when it is longer than 64 characters", () => {
      const tooLong = `Mars/${"Q".repeat(60)}`;
      expect(tooLong).toHaveLength(65);
      const message = refusal(tooLong);
      expect(message).not.toContain("QQQQ");
      expect(message).toContain("unknown time zone (not shown");
      const huge = refusal(`Mars/${"Q".repeat(100_000)}`);
      expect(huge).toBe(message);
      expect(huge.length).toBeLessThan(300);
    });

    it("is withheld whole when it holds a character outside printable ASCII", () => {
      for (const timeZone of ["Mars/Québec", "Mars/Q\nQ", "Mars/Q\u007fQ"]) {
        const message = refusal(timeZone);
        expect(message).not.toContain("Mars");
        expect(message).toContain("unknown time zone (not shown");
      }
    });

    it("is withheld when it is not a string", () => {
      for (const timeZone of [19870604, null, true, { zone: "Mars/Qwerty" }]) {
        const message = refusal(timeZone);
        for (const planted of ["19870604", "null", "true", "Qwerty"])
          expect(message).not.toContain(planted);
        expect(message).toContain("unknown time zone (not shown");
      }
    });
  });

  it("a text component reaches its code with no part of the text in any diagnostic", () => {
    assertNoDiagnosticPhiLeak({
      slots: [
        {
          name: "year",
          plant: (marker: string) => ({ year: marker }),
          expectCode: "DATES_NOT_A_NUMBER",
        },
        {
          name: "month",
          plant: (marker: string) => ({ year: 1987, month: marker }),
          expectCode: "DATES_NOT_A_NUMBER",
        },
        {
          name: "offsetMinutes",
          plant: (marker: string) => ({
            year: 1987,
            month: 6,
            day: 4,
            hour: 8,
            offsetMinutes: marker,
          }),
          expectCode: "DATES_NOT_A_NUMBER",
        },
        {
          name: "the value itself",
          plant: (marker: string) => marker,
          expectCode: "DATES_NOT_A_PARTS_OBJECT",
        },
      ],
      parse: (raw: unknown) => validateParts(raw),
      parseStrict: (raw: unknown) => assertValidParts(raw),
      getDiagnostics: (result) => (result.valid ? [] : result.issues),
      getModelIdentifiers: () => [],
    });
  });

  // The message for each code is fixed text: the component, its rule, and the range the contract
  // gives it, so the whole string is the expectation.
  it.each([
    [
      "a month that is NaN",
      { year: 1987, month: Number.NaN },
      "month",
      "month must be a finite number, not NaN or an infinity",
    ],
    [
      "a month that is not whole",
      { year: 1987, month: 6.375 },
      "month",
      "month must be a whole number",
    ],
    [
      "a month out of range",
      { year: 1987, month: 77 },
      "month",
      "month must be an integer in 1 to 12 (spec-native, January is 1, not 0)",
    ],
    [
      "a day out of range",
      { year: 1987, month: 6, day: 83 },
      "day",
      "day must be an integer in 1 to 31",
    ],
    [
      "a year that is not four digits",
      { year: 87 },
      "year",
      "year must be a four-digit year in 1000 to 9999. This package applies no century window and never interprets a two-digit year",
    ],
  ])("%s has its fixed message", (_name, value, component, message) => {
    const result = validateParts(value);
    expect(result.valid).toBe(false);
    if (result.valid) return;
    expect(result.issues.find((issue) => issue.component === component)?.message).toBe(message);
  });

  it("names a number passed in place of the parts by its kind", () => {
    const result = validateParts(19870604);
    expect(result.valid ? "" : result.issues[0]?.message).toBe(
      "a date-parts value must be an object carrying the components the contract names; received a number",
    );
  });

  it("does not report the last day of a month as a day that does not exist", () => {
    // Invalid for its hour, so the calendar check runs on the issue path, on the last day of each
    // month length.
    for (const [month, day] of [
      [4, 30],
      [5, 31],
      [2, 28],
    ] as const) {
      const result = validateParts({ year: 1987, month, day, hour: 47 });
      expect(result.valid ? [] : result.issues.map((issue) => issue.code)).toEqual([
        "DATES_OUT_OF_RANGE",
      ]);
    }
    const leap = validateParts({ year: 1988, month: 2, day: 29, hour: 47 });
    expect(leap.valid ? [] : leap.issues.map((issue) => issue.code)).toEqual([
      "DATES_OUT_OF_RANGE",
    ]);
  });
});
