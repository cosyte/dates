---
"@cosyte/dates": minor
---

`toInstant()` and `toZonedDateTime()` now throw the new `ZoneOptionError`, with the code `DATES_INVALID_ZONE_OPTION`, for an unknown `timeZone` option, an `offsetMinutes` option outside -1439 to 1439, or both options at once, where they threw a native `RangeError` or `TypeError`.

What a caller must change: each row below is one change, with what to search your code for. The native classes cannot be kept as aliases: `ZoneOptionError` extends `Error` directly, so a check for `RangeError` or `TypeError` around these calls no longer matches.

| Before                                                                            | After                                                                               | Find it in your code                                         |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `error instanceof RangeError` for an unknown `timeZone` option                    | `error instanceof ZoneOptionError`, or `error.code === "DATES_INVALID_ZONE_OPTION"` | `grep -rnw RangeError` near `toInstant` or `toZonedDateTime` |
| `error instanceof RangeError` for an `offsetMinutes` option outside -1439 to 1439 | the same                                                                            | the same search                                              |
| `error instanceof TypeError` for `timeZone` and `offsetMinutes` passed together   | the same                                                                            | `grep -rnw TypeError` near the same calls                    |
| `error.name === "RangeError"` or `"TypeError"` from these calls                   | `error.name === "ZoneOptionError"`                                                  | `grep -rnE "RangeError\|TypeError"`                          |

The message of each refusal is unchanged, so it still says which of the three cases it is, and an unknown `timeZone` is still named only when it is printable text of at most 64 characters. An `options` object whose `offsetMinutes` accessor answers a usable offset when checked and an unusable one when read again is now refused with the same `ZoneOptionError`, where the unusable answer used to reach Temporal and come back as Temporal's own `RangeError`. `DATES_ERROR_CODES` gains `DATES_INVALID_ZONE_OPTION`.
