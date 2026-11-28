---
"@cosyte/dates": patch
---

Validation issue messages and error messages no longer quote the value they were handed: a message names the component at fault and the rule it broke, never the component's value, the day, month, or year of a date that does not exist, or the local time a zone skips or repeats.

Before, an out-of-range message ended with `received the number 13`, a `no-such-calendar-date` message read `day 31 does not exist: April 1988 has 30 days`, and an `AmbiguousLocalTimeError` message opened with the local date and time. A date of birth or a clinical time could then reach a log through a message. Each message is now fixed text for its code and component, apart from the range the contract gives the component and the zone the caller passed. The issue codes, components, and error classes are unchanged.

What a caller must change: code that read a value back out of a message text, or compared a whole message string, must read the `component` and `code` of the issue, or its own input, instead.
