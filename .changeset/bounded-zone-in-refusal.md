---
"@cosyte/dates": patch
---

The `RangeError` that `toInstant()` and `toZonedDateTime()` throw for an unknown `timeZone` option now names the option only when it is printable ASCII text of at most 64 characters, and otherwise withholds it whole; before, it quoted any value at any length.

The error class and the `unknown time zone` opening are unchanged. A string longer than 64 characters, a string holding a control character or a character outside ASCII, and a value that is not a string now read `unknown time zone (not shown: it is not printable text of at most 64 characters)`.
