/**
 * The export-surface record, `release/public-api.json`, agrees with the declarations the build
 * writes, and the check names a drift without rewriting anything.
 *
 * `dist/index.d.ts` is what every consumer's editor and compiler reads, and nothing else in the
 * suite fails when an export leaves it or changes shape: the tests import `src/`. The check is
 * `cosyte-api-surface` from `@cosyte/script-utils`, which the `api-surface` script runs, here
 * against the build `test/global-setup.ts` makes fresh before any test file runs.
 *
 * Not under Deno, where nothing is built (see `_helpers/runtime.ts`).
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { packageRoot } from "./_helpers/paths.js";
import { READS_BUILD, binScript } from "./_helpers/runtime.js";

const RECORD = path.join(packageRoot, "release", "public-api.json");
const DECLARATIONS = path.join(packageRoot, "dist", "index.d.ts");
/** A subprocess that loads TypeScript is well over the suite's default timeout on a slow runner. */
const TIMEOUT = 60_000;

/** Run the check against the build, with a record of the test's choosing. */
function check(record: string): { status: number | null; output: string } {
  const run = spawnSync(
    process.execPath,
    [
      binScript("@cosyte/script-utils", "cosyte-api-surface"),
      "--declarations",
      DECLARATIONS,
      "--inventory",
      record,
    ],
    { cwd: packageRoot, encoding: "utf8", timeout: TIMEOUT },
  );
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

describe.skipIf(!READS_BUILD)("the export-surface record", () => {
  let scratch: string;

  beforeAll(() => {
    scratch = mkdtempSync(path.join(tmpdir(), "dates-api-surface-"));
  });

  afterAll(() => {
    rmSync(scratch, { recursive: true, force: true });
  });

  it("records every export the package root has", () => {
    const record = JSON.parse(readFileSync(RECORD, "utf8")) as {
      readonly exportCount: number;
      readonly exports: readonly { readonly name: string }[];
    };
    expect(record.exportCount).toBe(record.exports.length);
    expect(record.exports.map((entry) => entry.name)).toEqual(
      expect.arrayContaining([
        "validateParts",
        "assertValidParts",
        "toISO",
        "toTemporal",
        "toInstant",
        "DatePartsError",
        "DateParts",
        "IssueCode",
        "Temporal",
      ]),
    );
  });

  it("matches the declarations the build writes", { timeout: TIMEOUT }, () => {
    const result = check(RECORD);
    expect(result.status, result.output).toBe(0);
  });

  it("names a drift and rewrites nothing", { timeout: TIMEOUT }, () => {
    const record = JSON.parse(readFileSync(RECORD, "utf8")) as {
      readonly exportCount: number;
      readonly exports: readonly { readonly name: string }[];
    };
    const [dropped, ...kept] = record.exports;
    const copy = path.join(scratch, "drifted.json");
    const drifted = `${JSON.stringify({ ...record, exports: kept, exportCount: kept.length }, null, 2)}\n`;
    writeFileSync(copy, drifted);
    const before = readFileSync(RECORD, "utf8");

    const result = check(copy);

    expect(result.status, result.output).toBe(1);
    expect(result.output).toContain(dropped?.name ?? "an export");
    expect(readFileSync(copy, "utf8")).toBe(drifted);
    expect(readFileSync(RECORD, "utf8")).toBe(before);
  });
});
