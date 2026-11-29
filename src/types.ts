/**
 * The date-parts value every `@cosyte/*` parser hands back, and the only shape
 * this package accepts.
 *
 * Two rules make it a contract rather than a bag of numbers.
 *
 * 1. CONTIGUITY. Components are present from the most significant downward with
 *    no gaps. `{ year, month }` is legal; `{ year, day }` is not.
 * 2. PRECISION IS WHAT IS PRESENT. The least significant present component IS
 *    the precision of the value. Nothing here adds a component that was not
 *    supplied, and an absent `offsetMinutes` means the offset is UNKNOWN, which
 *    is not the same as UTC and not the same as the host zone.
 *
 * `month` is SPEC-NATIVE 1 to 12, not JavaScript's 0 to 11.
 */
export interface DateParts {
  /** Four digits, 1000 to 9999. Required. Two-digit years are never interpreted. */
  readonly year?: number;
  /** 1 to 12, spec-native. January is 1. */
  readonly month?: number;
  /** 1 to 31, and a day that exists in the given month of the given year. */
  readonly day?: number;
  /** 0 to 23. */
  readonly hour?: number;
  /** 0 to 59. */
  readonly minute?: number;
  /** 0 to 59. Leap seconds are not representable. */
  readonly second?: number;
  /** Sub-second precision as a fraction of one second: `0 <= fraction < 1`. */
  readonly fraction?: number;
  /**
   * Signed minutes from UTC, -1439 to 1439. ABSENT means the offset is unknown.
   * It never means zero, and it is never filled in from the host zone.
   */
  readonly offsetMinutes?: number;
}

/** The precision ladder, most significant first. */
export const PRECISION_LADDER = [
  "year",
  "month",
  "day",
  "hour",
  "minute",
  "second",
  "fraction",
] as const;

/** The least significant component present in a value IS its precision. */
export type Precision = (typeof PRECISION_LADDER)[number];

/** Every component name the contract defines. */
export type PartName = Precision | "offsetMinutes";

/**
 * The code of every issue `validateParts()` reports, one per rule a value can break. The key equals
 * the value, so `Object.values(DATES_ISSUE_CODES)` lists the whole set. The set may grow in any
 * release, so keep a default branch.
 *
 * @example
 * ```ts
 * import { DATES_ISSUE_CODES, validateParts } from "@cosyte/dates";
 *
 * const result = validateParts({ year: 2025, month: 2, day: 29 });
 * const code = result.valid ? undefined : result.issues[0]?.code;
 * code === DATES_ISSUE_CODES.DATES_NO_SUCH_CALENDAR_DATE; // => true
 * ```
 */
export const DATES_ISSUE_CODES = {
  /** The argument is not a date-parts object at all. */
  DATES_NOT_A_PARTS_OBJECT: "DATES_NOT_A_PARTS_OBJECT",
  /** A more significant component is absent while a less significant one is present. */
  DATES_MISSING_COMPONENT: "DATES_MISSING_COMPONENT",
  /** Reading the component threw, so its value could not be seen at all. */
  DATES_UNREADABLE: "DATES_UNREADABLE",
  /** The component is present but is not a number. */
  DATES_NOT_A_NUMBER: "DATES_NOT_A_NUMBER",
  /** The component is a number but is `NaN` or infinite. */
  DATES_NOT_FINITE: "DATES_NOT_FINITE",
  /** The component must be a whole number and is not. */
  DATES_NOT_AN_INTEGER: "DATES_NOT_AN_INTEGER",
  /** The component is outside the range the contract gives it. */
  DATES_OUT_OF_RANGE: "DATES_OUT_OF_RANGE",
  /** The year is not four digits. No century window is ever applied. */
  DATES_YEAR_NOT_FOUR_DIGITS: "DATES_YEAR_NOT_FOUR_DIGITS",
  /** The sub-second value carries detail below nanosecond resolution. */
  DATES_FINER_THAN_NANOSECOND: "DATES_FINER_THAN_NANOSECOND",
  /** An offset was given for a value that states no time of day. */
  DATES_OFFSET_WITHOUT_TIME_OF_DAY: "DATES_OFFSET_WITHOUT_TIME_OF_DAY",
  /** The components are each in range but together denote no real date. */
  DATES_NO_SUCH_CALENDAR_DATE: "DATES_NO_SUCH_CALENDAR_DATE",
} as const;

/** What a diagnostic says went wrong, one of the {@link DATES_ISSUE_CODES} values. */
export type IssueCode = (typeof DATES_ISSUE_CODES)[keyof typeof DATES_ISSUE_CODES];

/**
 * Each issue code's former kebab-case value, mapped to the code that replaced it. An issue carries
 * only the new code: this table is for a caller that stored or compares the old strings, to
 * translate them while they move.
 *
 * @deprecated Compare against {@link DATES_ISSUE_CODES} instead. This table is removed in the next
 * minor release.
 *
 * @example
 * ```ts
 * import { DATES_LEGACY_ISSUE_CODES } from "@cosyte/dates";
 *
 * DATES_LEGACY_ISSUE_CODES["out-of-range"]; // => "DATES_OUT_OF_RANGE"
 * ```
 */
export const DATES_LEGACY_ISSUE_CODES = {
  "not-a-parts-object": DATES_ISSUE_CODES.DATES_NOT_A_PARTS_OBJECT,
  "missing-component": DATES_ISSUE_CODES.DATES_MISSING_COMPONENT,
  unreadable: DATES_ISSUE_CODES.DATES_UNREADABLE,
  "not-a-number": DATES_ISSUE_CODES.DATES_NOT_A_NUMBER,
  "not-finite": DATES_ISSUE_CODES.DATES_NOT_FINITE,
  "not-an-integer": DATES_ISSUE_CODES.DATES_NOT_AN_INTEGER,
  "out-of-range": DATES_ISSUE_CODES.DATES_OUT_OF_RANGE,
  "year-not-four-digits": DATES_ISSUE_CODES.DATES_YEAR_NOT_FOUR_DIGITS,
  "finer-than-nanosecond": DATES_ISSUE_CODES.DATES_FINER_THAN_NANOSECOND,
  "offset-without-time-of-day": DATES_ISSUE_CODES.DATES_OFFSET_WITHOUT_TIME_OF_DAY,
  "no-such-calendar-date": DATES_ISSUE_CODES.DATES_NO_SUCH_CALENDAR_DATE,
} as const satisfies Readonly<Record<string, IssueCode>>;

/** One thing wrong with one component, named. */
export interface ValidationIssue {
  /** The component at fault, or `'value'` when the argument itself is wrong. */
  readonly component: PartName | "value";
  /** Which rule the component broke, one of the {@link IssueCode} values. */
  readonly code: IssueCode;
  /** Human-readable, names the component and the range or calendar rule broken. */
  readonly message: string;
}

/** A validated value, carrying only the recognized components that were present. */
export interface ValidPartsResult {
  /** Always `true` on this branch of {@link ValidationResult}. */
  readonly valid: true;
  /** The recognized components the value carried, and no others. */
  readonly parts: DateParts;
  /** The least significant component present. */
  readonly precision: Precision;
}

/** An invalid value, with every fault found rather than only the first. */
export interface InvalidPartsResult {
  /** Always `false` on this branch of {@link ValidationResult}. */
  readonly valid: false;
  /** Every fault found, at least one. */
  readonly issues: readonly ValidationIssue[];
}

/** What `validateParts()` returns: a valid value with its precision, or every fault found. */
export type ValidationResult = ValidPartsResult | InvalidPartsResult;

/**
 * How to place a value that carries no offset of its own onto the timeline.
 *
 * A value that DOES carry `offsetMinutes` is never re-zoned: its own offset is
 * what the sender said, and overriding it here would move the instant.
 */
export interface ZoneOptions {
  /** An IANA time zone identifier, for example `'America/New_York'`. */
  readonly timeZone?: string;
  /** A fixed offset in signed minutes from UTC, -1439 to 1439. */
  readonly offsetMinutes?: number;
}
