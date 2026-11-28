---
id: quickstart
title: Quickstart
sidebar_label: Quickstart
description: "Validate a date-parts value, render it at its own precision, and convert it to Temporal in one short program."
---

# Quickstart

A complete program. Save it as `quickstart.mjs` in a project where `@cosyte/dates` is installed and
run it with `node quickstart.mjs`. It is plain JavaScript that also compiles as TypeScript, so you
can save it as a `.ts` file in a TypeScript project instead.

```ts runnable
import { precisionOf, toISO, toInstant, toTemporal, validateParts } from "@cosyte/dates";

// A date of birth that arrived as a year and nothing more. It stays a year.
const birthYear = { year: 1988 };
console.log(toISO(birthYear), "| precision:", precisionOf(birthYear));

// A calendar date. No midnight is invented, and no zone is attached.
const admitted = { year: 1988, month: 5, day: 7 };
console.log(toISO(admitted), "| Temporal:", toTemporal(admitted).constructor.name);

// A timestamp whose sender stated its offset. The offset is kept exactly.
const collected = { year: 1988, month: 5, day: 7, hour: 13, minute: 45, offsetMinutes: 330 };
console.log(toISO(collected), "->", toInstant(collected).toString());

// The same timestamp with an unknown offset. Nothing guesses one.
const unknownZone = { year: 1988, month: 5, day: 7, hour: 13, minute: 45 };
try {
  toInstant(unknownZone);
} catch (error) {
  console.log(error instanceof Error ? error.name : error);
}

// A date that does not exist is refused, and says which rule it broke.
const result = validateParts({ year: 2025, month: 2, day: 29 });
console.log(result.valid ? "valid" : result.issues[0]?.message);
```

It prints:

```text
1988 | precision: year
1988-05-07 | Temporal: PlainDate
1988-05-07T13:45+05:30 -> 1988-05-07T08:15:00Z
MissingZoneError
day does not exist: it is past the last day of its month in the proleptic Gregorian calendar, in which a leap year adds one day to the second month
```

The output is the same under every host `TZ`: nothing here reads the machine's time zone.

## The shape it accepts

A parts value is a plain object: `year` (four digits), then optionally `month` (1 to 12, January is
1), `day`, `hour`, `minute`, `second`, `fraction` (of one second) and `offsetMinutes` (signed minutes
from UTC). Components run from `year` downward with no gaps, and whichever is the least significant
one present is the value's precision. [The date-parts contract](./date-parts-contract.md) has every
range and rule.

## Next

- [Put two senders' timestamps on one timeline](./order-events-from-two-senders.md): the tutorial,
  from a handful of local times to one ordered list of instants.
- [Validate a date-parts value](./validate-date-parts.md): check a value before you trust it, and
  read every fault.
- [Render or convert a value at its own precision](./render-and-convert.md): ISO 8601 strings and
  Temporal objects.
- [Get an instant from a local time](./get-an-instant.md): say which zone applies, and settle a
  daylight-saving refusal.
- [Precision](./concepts-precision.md) and [Zones and instants](./concepts-zones.md): why it works
  this way.
- [Troubleshooting](./troubleshooting.md): what to do when a call refuses.
