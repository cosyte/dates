/**
 * Every error this package throws carries a code from `DATES_ERROR_CODES`, so a caller can branch
 * on `code` as well as on the class, and the code set is a reviewed snapshot.
 */

import { sortedCodeSet } from "@cosyte/test-utils";
import { describe, expect, it } from "vitest";

import {
  AmbiguousLocalTimeError,
  DATES_ERROR_CODES,
  DatePartsError,
  MissingZoneError,
  PrecisionError,
  toInstant,
  toISO,
  toTemporal,
  ZoneOptionError,
} from "../src/index.js";

/** What `run` threw, or `undefined` when it returned. */
function thrownBy(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("the error codes", () => {
  it("are the reviewed set, each key equal to its value", () => {
    // A change here is a change to the public API: adding a code needs nothing from a caller,
    // renaming or removing one does.
    expect(sortedCodeSet(DATES_ERROR_CODES)).toMatchInlineSnapshot(`
      [
        "DATES_AMBIGUOUS_LOCAL_TIME",
        "DATES_INSUFFICIENT_PRECISION",
        "DATES_INVALID_PARTS",
        "DATES_INVALID_ZONE_OPTION",
        "DATES_MISSING_ZONE",
      ]
    `);
    for (const [key, value] of Object.entries(DATES_ERROR_CODES)) expect(value).toBe(key);
  });

  it("are carried by each error class, one code per class", () => {
    expect(new DatePartsError([]).code).toBe("DATES_INVALID_PARTS");
    expect(new MissingZoneError("").code).toBe("DATES_MISSING_ZONE");
    expect(new PrecisionError("", "year").code).toBe("DATES_INSUFFICIENT_PRECISION");
    expect(new AmbiguousLocalTimeError("").code).toBe("DATES_AMBIGUOUS_LOCAL_TIME");
    expect(new ZoneOptionError("").code).toBe("DATES_INVALID_ZONE_OPTION");
  });

  it("reach a caller on what each conversion throws", () => {
    const invalid = thrownBy(() => toISO({ year: 2025, month: 2, day: 29 }));
    expect(invalid).toBeInstanceOf(DatePartsError);
    expect((invalid as DatePartsError).code).toBe(DATES_ERROR_CODES.DATES_INVALID_PARTS);
    // A conversion's refusal carries frozen issues, the way validateParts returns them.
    expect(Object.isFrozen((invalid as DatePartsError).issues)).toBe(true);
    expect(Object.isFrozen((invalid as DatePartsError).issues[0])).toBe(true);

    const noZone = thrownBy(() => toInstant({ year: 2026, month: 3, day: 9, hour: 8 }));
    expect(noZone).toBeInstanceOf(MissingZoneError);
    expect((noZone as MissingZoneError).code).toBe(DATES_ERROR_CODES.DATES_MISSING_ZONE);

    const coarse = thrownBy(() => toTemporal({ year: 1988 }));
    expect(coarse).toBeInstanceOf(PrecisionError);
    expect((coarse as PrecisionError).code).toBe(DATES_ERROR_CODES.DATES_INSUFFICIENT_PRECISION);

    const repeated = thrownBy(() =>
      toInstant(
        { year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
        { timeZone: "America/New_York" },
      ),
    );
    expect(repeated).toBeInstanceOf(AmbiguousLocalTimeError);
    expect((repeated as AmbiguousLocalTimeError).code).toBe(
      DATES_ERROR_CODES.DATES_AMBIGUOUS_LOCAL_TIME,
    );

    const local = { year: 2026, month: 3, day: 9, hour: 8 };
    for (const options of [
      { timeZone: "Mars/Olympus_Mons" },
      { offsetMinutes: 1440 },
      { timeZone: "UTC", offsetMinutes: 0 },
    ]) {
      const refused = thrownBy(() => toInstant(local, options));
      expect(refused).toBeInstanceOf(ZoneOptionError);
      expect((refused as ZoneOptionError).code).toBe(DATES_ERROR_CODES.DATES_INVALID_ZONE_OPTION);
    }
  });

  it("are the only errors a conversion throws: no native RangeError or TypeError reaches a caller", () => {
    const local = { year: 2026, month: 3, day: 9, hour: 8 };
    for (const options of [
      { timeZone: "Mars/Olympus_Mons" },
      { offsetMinutes: 1.5 },
      { timeZone: "UTC", offsetMinutes: 0 },
    ]) {
      const refused = thrownBy(() => toInstant(local, options));
      expect(refused).not.toBeInstanceOf(RangeError);
      expect(refused).not.toBeInstanceOf(TypeError);
      expect(refused).toHaveProperty("code");
    }
  });
});
