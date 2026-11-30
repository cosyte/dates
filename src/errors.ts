import { type ValidationIssue } from "./types.js";

/**
 * The code of every error this package's own error classes carry, one per class. The key equals the
 * value, so `Object.values(DATES_ERROR_CODES)` lists the whole set. A caller narrows with
 * `instanceof`, or on `code` where an error has crossed a boundary that loses its class. The set may
 * grow in any release, so keep a default branch.
 *
 * @example
 * ```ts
 * import { DATES_ERROR_CODES, toISO } from "@cosyte/dates";
 *
 * let code = "";
 * try {
 *   toISO({ year: 2025, month: 2, day: 29 });
 * } catch (error) {
 *   if (error instanceof Error && "code" in error) code = String(error.code);
 * }
 * code === DATES_ERROR_CODES.DATES_INVALID_PARTS; // => true
 * ```
 */
export const DATES_ERROR_CODES = {
  /** {@link DatePartsError}: the value does not satisfy the date-parts contract. */
  DATES_INVALID_PARTS: "DATES_INVALID_PARTS",
  /** {@link MissingZoneError}: an instant was asked for and no zone was stated. */
  DATES_MISSING_ZONE: "DATES_MISSING_ZONE",
  /** {@link PrecisionError}: the value is too coarse for what was asked. */
  DATES_INSUFFICIENT_PRECISION: "DATES_INSUFFICIENT_PRECISION",
  /** {@link AmbiguousLocalTimeError}: the local time is skipped or repeated in the zone. */
  DATES_AMBIGUOUS_LOCAL_TIME: "DATES_AMBIGUOUS_LOCAL_TIME",
  /** {@link ZoneOptionError}: the `timeZone` or `offsetMinutes` option cannot be used. */
  DATES_INVALID_ZONE_OPTION: "DATES_INVALID_ZONE_OPTION",
} as const;

/** The code an error of this package carries, one of the {@link DATES_ERROR_CODES} values. */
export type DatesErrorCode = (typeof DATES_ERROR_CODES)[keyof typeof DATES_ERROR_CODES];

/**
 * A conversion was asked for a value that validation reports invalid.
 *
 * `issues` is the SAME array `validateParts()` returns for that value, so a
 * caller that catches this never has to validate again to learn what was wrong,
 * and a conversion never returns a coerced or clamped stand-in.
 *
 * @example
 * ```ts
 * try {
 *   toISO({ year: 2025, month: 2, day: 29 });
 * } catch (error) {
 *   if (error instanceof DatePartsError) error.issues[0]?.code; // 'DATES_NO_SUCH_CALENDAR_DATE'
 * }
 * ```
 */
export class DatePartsError extends Error {
  /** Always `DATES_INVALID_PARTS`. */
  readonly code: typeof DATES_ERROR_CODES.DATES_INVALID_PARTS =
    DATES_ERROR_CODES.DATES_INVALID_PARTS;

  /** Every fault `validateParts()` found in the value, in the order it found them. */
  readonly issues: readonly ValidationIssue[];

  /** @param issues - Every fault `validateParts()` found in the value. */
  constructor(issues: readonly ValidationIssue[]) {
    super(`invalid date parts: ${issues.map((issue) => issue.message).join("; ")}`);
    this.name = "DatePartsError";
    this.issues = issues;
  }
}

/**
 * An absolute instant was asked for, and nothing said which zone the local time
 * is in.
 *
 * This package never falls back to the host timezone, to UTC, or to any other
 * default, because a fallback turns an unknown into a plausible wrong answer.
 *
 * @example
 * ```ts
 * toInstant({ year: 2026, month: 3, day: 9, hour: 8, minute: 5 }); // throws MissingZoneError
 * ```
 */
export class MissingZoneError extends Error {
  /** Always `DATES_MISSING_ZONE`. */
  readonly code: typeof DATES_ERROR_CODES.DATES_MISSING_ZONE = DATES_ERROR_CODES.DATES_MISSING_ZONE;

  /** @param message - What was asked for, and how to say which zone applies. */
  constructor(message: string) {
    super(message);
    this.name = "MissingZoneError";
  }
}

/**
 * The value does not carry enough precision for what was asked, and supplying
 * the missing components would mean inventing them.
 *
 * @example
 * ```ts
 * try {
 *   toTemporal({ year: 1988 });
 * } catch (error) {
 *   if (error instanceof PrecisionError) error.precision; // 'year'
 * }
 * ```
 */
export class PrecisionError extends Error {
  /** Always `DATES_INSUFFICIENT_PRECISION`. */
  readonly code: typeof DATES_ERROR_CODES.DATES_INSUFFICIENT_PRECISION =
    DATES_ERROR_CODES.DATES_INSUFFICIENT_PRECISION;

  /** The precision the value actually has. */
  readonly precision: string;

  /**
   * @param message - What was asked for, and which components it needs.
   * @param precision - The precision the value actually has.
   */
  constructor(message: string, precision: string) {
    super(message);
    this.name = "PrecisionError";
    this.precision = precision;
  }
}

/**
 * A local time was placed in a named zone where it does not exist, or exists
 * twice.
 *
 * Both cases are resolved by REFUSING rather than by picking. A daylight-saving
 * transition is exactly where a silent choice shifts a clinical timeline by an
 * hour, so the caller is told and decides.
 *
 * @example
 * ```ts
 * const local = { year: 2026, month: 11, day: 1, hour: 1, minute: 30 };
 * toInstant(local, { timeZone: "America/New_York" });
 * // throws AmbiguousLocalTimeError: the local time happens twice in America/New_York ...
 * ```
 */
export class AmbiguousLocalTimeError extends Error {
  /** Always `DATES_AMBIGUOUS_LOCAL_TIME`. */
  readonly code: typeof DATES_ERROR_CODES.DATES_AMBIGUOUS_LOCAL_TIME =
    DATES_ERROR_CODES.DATES_AMBIGUOUS_LOCAL_TIME;

  /** @param message - The zone, and the candidate offsets where there are two. It never names the local time. */
  constructor(message: string) {
    super(message);
    this.name = "AmbiguousLocalTimeError";
  }
}

/**
 * The zone options of a conversion cannot be used: a `timeZone` Temporal does not know, an
 * `offsetMinutes` that is not a whole number from -1439 to 1439, or both options at once.
 *
 * It is the caller's own option that is refused, never the value being converted, so the
 * conversion places nothing on the timeline rather than guessing which zone was meant.
 *
 * @example
 * ```ts
 * try {
 *   toInstant({ year: 2026, month: 3, day: 9, hour: 8 }, { offsetMinutes: 1440 });
 * } catch (error) {
 *   if (error instanceof ZoneOptionError) error.code; // 'DATES_INVALID_ZONE_OPTION'
 * }
 * ```
 */
export class ZoneOptionError extends Error {
  /** Always `DATES_INVALID_ZONE_OPTION`. */
  readonly code: typeof DATES_ERROR_CODES.DATES_INVALID_ZONE_OPTION =
    DATES_ERROR_CODES.DATES_INVALID_ZONE_OPTION;

  /** @param message - Which option was refused, and what it must be. It names a `timeZone` only when it is short printable text. */
  constructor(message: string) {
    super(message);
    this.name = "ZoneOptionError";
  }
}
