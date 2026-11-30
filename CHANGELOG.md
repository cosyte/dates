# Changelog

## 0.3.0

### Minor Changes

- 2a8fac9: `toInstant()` and `toZonedDateTime()` now throw the new `ZoneOptionError`, with the code `DATES_INVALID_ZONE_OPTION`, for an unknown `timeZone` option, an `offsetMinutes` option outside -1439 to 1439, or both options at once, where they threw a native `RangeError` or `TypeError`.

  What a caller must change: each row below is one change, with what to search your code for. The native classes cannot be kept as aliases: `ZoneOptionError` extends `Error` directly, so a check for `RangeError` or `TypeError` around these calls no longer matches.

  | Before                                                                            | After                                                                               | Find it in your code                                         |
  | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
  | `error instanceof RangeError` for an unknown `timeZone` option                    | `error instanceof ZoneOptionError`, or `error.code === "DATES_INVALID_ZONE_OPTION"` | `grep -rnw RangeError` near `toInstant` or `toZonedDateTime` |
  | `error instanceof RangeError` for an `offsetMinutes` option outside -1439 to 1439 | the same                                                                            | the same search                                              |
  | `error instanceof TypeError` for `timeZone` and `offsetMinutes` passed together   | the same                                                                            | `grep -rnw TypeError` near the same calls                    |
  | `error.name === "RangeError"` or `"TypeError"` from these calls                   | `error.name === "ZoneOptionError"`                                                  | `grep -rnE "RangeError\|TypeError"`                          |

  The message of each refusal is unchanged, so it still says which of the three cases it is, and an unknown `timeZone` is still named only when it is printable text of at most 64 characters. An `options` object whose `offsetMinutes` accessor answers a usable offset when checked and an unusable one when read again is now refused with the same `ZoneOptionError`, where the unusable answer used to reach Temporal and come back as Temporal's own `RangeError`. `DATES_ERROR_CODES` gains `DATES_INVALID_ZONE_OPTION`.

## 0.2.1

### Patch Changes

- fd098f1: The `RangeError` that `toInstant()` and `toZonedDateTime()` throw for an unknown `timeZone` option now names the option only when it is printable ASCII text of at most 64 characters, and otherwise withholds it whole; before, it quoted any value at any length.

  The error class and the `unknown time zone` opening are unchanged. A string longer than 64 characters, a string holding a control character or a character outside ASCII, and a value that is not a string now read `unknown time zone (not shown: it is not printable text of at most 64 characters)`.

## 0.2.0

### Minor Changes

- 1984b60: What a caller must change: every issue code `validateParts()` reports is now UPPER_SNAKE with the `DATES_` prefix (`out-of-range` is now `DATES_OUT_OF_RANGE`), listed in the new `DATES_ISSUE_CODES` registry, so replace each kebab-case code your code compares against with its new value from the table.

  | Before                       | After                              | How to find it in your code             |
  | ---------------------------- | ---------------------------------- | --------------------------------------- |
  | `not-a-parts-object`         | `DATES_NOT_A_PARTS_OBJECT`         | `grep -rn "not-a-parts-object"`         |
  | `missing-component`          | `DATES_MISSING_COMPONENT`          | `grep -rn "missing-component"`          |
  | `unreadable`                 | `DATES_UNREADABLE`                 | `grep -rnw "unreadable"`                |
  | `not-a-number`               | `DATES_NOT_A_NUMBER`               | `grep -rn "not-a-number"`               |
  | `not-finite`                 | `DATES_NOT_FINITE`                 | `grep -rn "not-finite"`                 |
  | `not-an-integer`             | `DATES_NOT_AN_INTEGER`             | `grep -rn "not-an-integer"`             |
  | `out-of-range`               | `DATES_OUT_OF_RANGE`               | `grep -rn "out-of-range"`               |
  | `year-not-four-digits`       | `DATES_YEAR_NOT_FOUR_DIGITS`       | `grep -rn "year-not-four-digits"`       |
  | `finer-than-nanosecond`      | `DATES_FINER_THAN_NANOSECOND`      | `grep -rn "finer-than-nanosecond"`      |
  | `offset-without-time-of-day` | `DATES_OFFSET_WITHOUT_TIME_OF_DAY` | `grep -rn "offset-without-time-of-day"` |
  | `no-such-calendar-date`      | `DATES_NO_SUCH_CALENDAR_DATE`      | `grep -rn "no-such-calendar-date"`      |

  An issue's `code` is a string, and one issue cannot carry two, so the old values are not emitted in this release: a comparison against an old value is false from this release on. In TypeScript the compiler flags each one, because `IssueCode` no longer admits the old strings. In JavaScript, run the searches above. Compare against `DATES_ISSUE_CODES.DATES_OUT_OF_RANGE` rather than a literal, so a future rename fails to compile. For codes you stored (in a database or a log query), the new `DATES_LEGACY_ISSUE_CODES` maps each old value to its new code. It is marked `@deprecated` and is removed in the next minor release. The `component` and `message` of every issue are unchanged.

## 0.1.7

### Patch Changes

- 20f2832: Each of the four error classes now carries a `code` from the new `DATES_ERROR_CODES` export, and every result `validateParts` and `assertValidParts` return is frozen, issues included.

  `DatePartsError` carries `DATES_INVALID_PARTS`, `PrecisionError` `DATES_INSUFFICIENT_PRECISION`, `MissingZoneError` `DATES_MISSING_ZONE`, and `AmbiguousLocalTimeError` `DATES_AMBIGUOUS_LOCAL_TIME`; the type of the set is `DatesErrorCode`. A valid result, its `parts`, an invalid result, its `issues` array, each issue, and the `issues` of a thrown `DatePartsError` are now frozen with `Object.freeze`.

  What a caller must change: code that changed a returned result, its `parts`, or its `issues` in place must copy it first, for example `{ ...result.parts }`. In strict mode such a write now throws a `TypeError`.

- a9990ee: Validation issue messages and error messages no longer quote the value they were handed: a message names the component at fault and the rule it broke, never the component's value, the day, month, or year of a date that does not exist, or the local time a zone skips or repeats.

  Before, an out-of-range message ended with `received the number 13`, a `no-such-calendar-date` message read `day 31 does not exist: April 1988 has 30 days`, and an `AmbiguousLocalTimeError` message opened with the local date and time. A date of birth or a clinical time could then reach a log through a message. Each message is now fixed text for its code and component, apart from the range the contract gives the component and the zone the caller passed. The issue codes, components, and error classes are unchanged.

  What a caller must change: code that read a value back out of a message text, or compared a whole message string, must read the `component` and `code` of the issue, or its own input, instead.

- 7ceef45: The README now says every release is a patch and a patch can carry a breaking change, so pin an exact version; its install example uses `pnpm add --save-exact`.

  Before, the README said a breaking change would ship in a new minor version and never in a patch. A breaking change now ships in a patch whose changelog entry has a paragraph that opens "What a caller must change:".

- 3f55f3a: The package root now exports `VERSION`, the installed version as a string, and the tarball now carries `TRADEMARKS.md`.

## 0.1.6

### Patch Changes

- 2a53665: Validation and conversion do less work per value, with every result and error unchanged.

  `validateParts` and every converter now check a value without building intermediate objects, so a
  valid value costs its result and nothing else, and reading a `fraction` no longer runs a regular
  expression. `toISO` spells its string in one step. `toInstant`, `toZonedDateTime` and `toTemporal`
  build only the Temporal object they return: at a fixed offset the instant is computed directly, and
  in a named zone the local time is placed without an intermediate `PlainDateTime`. A named zone is
  checked to exist once per process rather than on every call. Nothing a caller passes or receives
  changes, so there is nothing to adapt.

## 0.1.5

### Patch Changes

- b598d53: No behavior changes: we mark each line no input can reach with a coverage exception that names its reason, so the test suite can hold every coverage metric at 100.

  The converters now read the date components a validated value is known to carry through one internal helper, which returns exactly what the inline reads did.

- 5deee76: The type declarations now describe the fields of each validation result and of `DatePartsError`.

  `ValidationIssue.code`, `DatePartsError.issues`, and the `valid`, `parts`, `precision` and `issues`
  fields of the two result types now carry doc comments, which an editor shows on hover, and three
  existing comments use US spelling. No behavior changes.

## 0.1.4

### Patch Changes

- 131d0c8: Built with tsup 9 through the shared `@cosyte/process` toolchain. The runtime code is unchanged; `dist/index.d.ts` now lists the type-only exports in their own `export type {}` statement, which resolves to the same types.

## 0.1.3

### Patch Changes

- 8c85aa7: The README follows the house layout, with sections for support and security, and the installation page names Node 26, which CI now tests.

## 0.1.2

### Patch Changes

- 3b32ce3: Validation messages now write a range with "to", for example `month must be an integer in 1 to 12`, where they wrote `1-12`.

  The issue codes (`out-of-range`, `year-not-four-digits`) and the error classes are unchanged, so code that branches on `code` or on the error class needs no change. Code that matches the message text has to follow: the year, month, day, hour, minute, second, and `offsetMinutes` range messages, and the `RangeError` an out-of-range `offsetMinutes` option throws, all use "to" now. The same wording reaches the type declarations' doc comments.

- fa6a741: The type declarations now carry a usage example for every exported function and error class, so an editor shows one on hover.

  Runtime behavior is unchanged. The repository's build, lint, format, type-check and test setup moved to the shared Cosyte configs, which add a 90% coverage gate, and CI now runs on Node 22 and Node 24.

## 0.1.1

### Patch Changes

- 38e450f: Published through npm trusted publishing, with provenance.

  The code, types and README are unchanged from 0.1.0.

## 0.1.0

### Minor Changes

- 6ba2afd: First release of `@cosyte/dates`: validate, render and convert the date parts the `@cosyte/*` parsers return, without adding precision a value did not state or guessing a time zone.

  What you can depend on from this release: `validateParts`, `isValidParts` and `assertValidParts`, which report every fault in a value and name the rule each one broke; `precisionOf`; `toISO`, which renders ISO 8601 at the value's own precision; `toTemporal`, which returns the narrowest Temporal type that carries everything the value states; `toZonedDateTime` and `toInstant`, which need a time of day and a zone and never fall back to the host zone or to UTC; the re-exported `Temporal`; the shape of `DateParts`; the issue codes; and the four error classes, `DatePartsError`, `MissingZoneError`, `PrecisionError` and `AmbiguousLocalTimeError`.

  What the version number promises: while it is below 1.0.0, a breaking change to any of the above ships in a new minor version, never a patch, and its entry here says what broke and what to do instead. A fix that changes nothing else a consumer relies on ships as a patch.

  Not covered yet: parsing vendor date text (the parsers do that), two-digit years (never interpreted), arithmetic, comparison or formatting helpers (convert with `toTemporal()` and use Temporal for those), locale-aware output, years outside 1000 to 9999, calendars other than the proleptic Gregorian, and leap seconds.
