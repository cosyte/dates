---
"@cosyte/dates": patch
---

Each of the four error classes now carries a `code` from the new `DATES_ERROR_CODES` export, and every result `validateParts` and `assertValidParts` return is frozen, issues included.

`DatePartsError` carries `DATES_INVALID_PARTS`, `PrecisionError` `DATES_INSUFFICIENT_PRECISION`, `MissingZoneError` `DATES_MISSING_ZONE`, and `AmbiguousLocalTimeError` `DATES_AMBIGUOUS_LOCAL_TIME`; the type of the set is `DatesErrorCode`. A valid result, its `parts`, an invalid result, its `issues` array, each issue, and the `issues` of a thrown `DatePartsError` are now frozen with `Object.freeze`.

What a caller must change: code that changed a returned result, its `parts`, or its `issues` in place must copy it first, for example `{ ...result.parts }`. In strict mode such a write now throws a `TypeError`.
