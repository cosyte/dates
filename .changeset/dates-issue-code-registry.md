---
"@cosyte/dates": minor
---

What a caller must change: every issue code `validateParts()` reports is now UPPER_SNAKE with the `DATES_` prefix (`out-of-range` is now `DATES_OUT_OF_RANGE`), listed in the new `DATES_ISSUE_CODES` registry, so replace each kebab-case code your code compares against with its new value from the table.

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
