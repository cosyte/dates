import { readFileSync } from "node:fs";

import { cosyteVitest } from "@cosyte/vitest-config";

/** The coverage floor in `quality-floor.json`, for every metric. */
interface CoverageFloor {
  readonly lines: number;
  readonly branches: number;
  readonly functions: number;
  readonly statements: number;
}

// `quality-floor.json` is the one place the coverage numbers are written, so the gate here reads
// them rather than keeping a second copy that could disagree. A floor only rises
// (`pnpm quality:raise`): a line no input can reach carries an inline `v8 ignore` comment naming
// its reason, never a lowered number there.
const qualityFloor = JSON.parse(
  readFileSync(new URL("quality-floor.json", import.meta.url), "utf8"),
) as { readonly packages: { readonly ".": { readonly coverage: CoverageFloor } } };
const { lines, branches, functions, statements } = qualityFloor.packages["."].coverage;

// The shared Cosyte test setup (@cosyte/vitest-config): v8 coverage over `src/`, gated at the
// floor on top of the shared 90.
export default cosyteVitest({
  coverageThresholds: { lines, branches, functions, statements },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    // Child processes are spawned by the TZ matrix, the no-output contract and
    // the README example, and a cold build can be slow on a shared runner.
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
