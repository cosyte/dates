---
id: errors-and-issue-codes
title: Errors and issue codes
sidebar_label: Errors and issue codes
description: "Every error @cosyte/dates throws and every issue code validation reports: what raises each one, and what it carries."
---

# Errors and issue codes

Every refusal in `@cosyte/dates` is named: a function either throws one of the errors below, or, for
`validateParts()`, returns issues with one of the codes below. Nothing is logged and nothing is
returned in place of a refusal. [Troubleshooting](./troubleshooting.md) says what to do about each.

## Errors

The four named classes are exported and extend `Error`, so `instanceof` works on each. The other two
are the JavaScript built-ins.

| Error                     | Thrown by                                              | `code`                         | Carries     |
| ------------------------- | ------------------------------------------------------ | ------------------------------ | ----------- |
| `DatePartsError`          | `assertValidParts`, `precisionOf`, and every converter | `DATES_INVALID_PARTS`          | `issues`    |
| `PrecisionError`          | `toTemporal`, `toZonedDateTime`, `toInstant`           | `DATES_INSUFFICIENT_PRECISION` | `precision` |
| `MissingZoneError`        | `toZonedDateTime`, `toInstant`                         | `DATES_MISSING_ZONE`           | the message |
| `AmbiguousLocalTimeError` | `toZonedDateTime`, `toInstant`                         | `DATES_AMBIGUOUS_LOCAL_TIME`   | the message |
| `RangeError`              | `toZonedDateTime`, `toInstant`                         | none                           | the message |
| `TypeError`               | `toZonedDateTime`, `toInstant`                         | none                           | the message |

Each of the four named classes carries a `code` from `DATES_ERROR_CODES`, where each key equals its
value, so a caller can branch on `code` where an error has lost its class (after crossing a worker
or a serializer, for example). The set may grow in any release, so keep a default branch.

The converters are `toISO`, `toTemporal`, `toZonedDateTime` and `toInstant`.

### `DatePartsError`

The value failed validation. `issues` is the same array `validateParts()` returns for that value,
and the message joins each issue's message. See [`DatePartsError`](./api/README.md#datepartserror).

### `PrecisionError`

The value lacks a component the call needs, and adding it would mean inventing it. `toTemporal()`
throws it for a value with only a year; `toZonedDateTime()` and `toInstant()` throw it for a value
with no time of day. `precision` is the precision the value has. From those two, when the value
also has no zone, the message says that too. See [`PrecisionError`](./api/README.md#precisionerror).

### `MissingZoneError`

An instant was asked for, the value has no `offsetMinutes`, and no `timeZone` or `offsetMinutes`
option was passed. See [`MissingZoneError`](./api/README.md#missingzoneerror).

### `AmbiguousLocalTimeError`

The local time does not exist in the named zone, because a daylight-saving transition skips it, or
exists twice, because one repeats it. The message names the zone, says which, and for a repeated
time names both candidate offsets. It never names the local time. See [`AmbiguousLocalTimeError`](./api/README.md#ambiguouslocaltimeerror).

### `RangeError`

For a value with no `offsetMinutes`: the `timeZone` option is not an identifier Temporal knows, or
the `offsetMinutes` option is not a whole number from -1439 to 1439.

An unknown `timeZone` is named in the message when it is printable ASCII text of at most 64
characters. Anything else (a longer string, a line break or other control character, a character
outside ASCII, or a value that is not a string) is withheld whole, never cut. An out-of-range
`offsetMinutes` is never named.

### `TypeError`

Both the `timeZone` and the `offsetMinutes` options were passed for a value with no
`offsetMinutes`.

## Issue codes

`validateParts()` returns one issue per fault, each a
[`ValidationIssue`](./api/README.md#validationissue) with a `component`, a `code` and a `message`.
The `component` is the name of the component at fault, or `value` when the argument itself is
wrong. The type of `code` is [`IssueCode`](./api/README.md#issuecode), and every code is a key of
[`DATES_ISSUE_CODES`](./api/README.md#dates_issue_codes), where each key equals its value. The set
may grow in any release, so keep a default branch.

| Code                               | Component        | Raised when                                                                                       |
| ---------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------- |
| `DATES_NOT_A_PARTS_OBJECT`         | `value`          | the argument is not an object, or is `null`, an array or a JavaScript `Date`                      |
| `DATES_MISSING_COMPONENT`          | the missing one  | there is no `year`, or a more significant component is absent while a less significant one is set |
| `DATES_UNREADABLE`                 | the one read     | reading the component threw, so its value could not be seen                                       |
| `DATES_NOT_A_NUMBER`               | the one at fault | the component is present but is not a number                                                      |
| `DATES_NOT_FINITE`                 | the one at fault | the component is `NaN` or infinite                                                                |
| `DATES_NOT_AN_INTEGER`             | the one at fault | the component must be a whole number and is not                                                   |
| `DATES_OUT_OF_RANGE`               | the one at fault | the component is outside its range in [the contract](./date-parts-contract.md#components)         |
| `DATES_YEAR_NOT_FOUR_DIGITS`       | `year`           | the year is a whole number outside 1000 to 9999; no century window is applied                     |
| `DATES_FINER_THAN_NANOSECOND`      | `fraction`       | `fraction` has more than nine decimal places; it is not rounded                                   |
| `DATES_OFFSET_WITHOUT_TIME_OF_DAY` | `offsetMinutes`  | `offsetMinutes` is set on a value with no `hour`                                                  |
| `DATES_NO_SUCH_CALENDAR_DATE`      | `day`            | each component is in range, but together they name no real date                                   |

No message quotes the value: a message names the component at fault and the rule it broke, and a
`DATES_NO_SUCH_CALENDAR_DATE` message names neither the day, the month, nor the year. The message of a
`DatePartsError` joins its issues' messages. The `component` and `code` of an issue carry no value.

Up to 0.1.7 the codes were kebab-case (`out-of-range` is now `DATES_OUT_OF_RANGE`). The
deprecated [`DATES_LEGACY_ISSUE_CODES`](./api/README.md#dates_legacy_issue_codes) maps each old
value to its new code, for a caller that stored the old strings. An issue carries only the new
code, and the table is removed in the next minor release.
