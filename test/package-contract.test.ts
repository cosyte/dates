import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { VERSION } from "../src/index.js";

import { distEntry, packageRoot } from "./_helpers/paths.js";
import { oneLineDescription, readReadme, section } from "./_helpers/readme.js";
import { runBuiltPackageScript } from "./_helpers/run.js";
import { READS_BUILD } from "./_helpers/runtime.js";

interface Manifest {
  readonly name?: string;
  readonly version?: string;
  readonly license?: string;
  readonly type?: string;
  readonly description?: string;
  readonly engines?: Record<string, string>;
  readonly dependencies?: Record<string, string>;
  readonly peerDependencies?: Record<string, string>;
  readonly optionalDependencies?: Record<string, string>;
  readonly files?: readonly string[];
}

const manifest = JSON.parse(
  readFileSync(path.join(packageRoot, "package.json"), "utf8"),
) as Manifest;

// Criterion: the manifest declares the package identity.
describe("package identity", () => {
  it("declares the settled name, licence, module format and engine floor", () => {
    expect(manifest.name).toBe("@cosyte/dates");
    expect(manifest.license).toBe("MIT");
    expect(manifest.type).toBe("module");
    expect(manifest.engines?.["node"]).toBe(">=22.0.0");
  });

  // The version is written by the release (`changeset version`), never by hand, so it is held to
  // the changelog that same release writes rather than to a literal. A literal here fails the
  // "Version Packages" pull request that ships the next version. `0.0.0` is the one version with no
  // changelog section, because nothing is ever released at it.
  it("declares a plain release version that CHANGELOG.md records", () => {
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    if (manifest.version !== "0.0.0") {
      const changelog = readFileSync(path.join(packageRoot, "CHANGELOG.md"), "utf8");
      expect(changelog.split("\n")).toContain(`## ${manifest.version ?? ""}`);
    }
  });

  // The release writes both: `changeset version` the manifest, `cosyte-process sync-version` the
  // constant, so the two can only disagree if one of them was edited by hand.
  it("exports VERSION, equal to the manifest version", () => {
    expect(VERSION).toBe(manifest.version);
  });

  // A notice that is tracked but not listed in `files` never reaches the person who installs it.
  it("lists every notice it carries in the tarball", () => {
    expect(manifest.files).toEqual(
      expect.arrayContaining(["dist", "LICENSE", "README.md", "CHANGELOG.md", "TRADEMARKS.md"]),
    );
  });

  it("carries a full MIT licence text naming the copyright owner", () => {
    const licence = readFileSync(path.join(packageRoot, "LICENSE"), "utf8");
    expect(licence).toContain("MIT License");
    // The legal name, as every copyright line carries it.
    expect(licence).toMatch(/^Copyright \(c\) \d{4} Cosyte LLC$/m);
    expect(licence).toContain("Permission is hereby granted, free of charge");
    expect(licence).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
    expect(licence).toContain("WITHOUT WARRANTY OF ANY KIND");
  });
});

// Criterion: at most one declared runtime dependency, and no runtime dependency
// whose name begins `@cosyte/`. The parsers stay zero-dependency because this
// package exists; it must not turn round and depend back on them.
describe("the runtime dependency ceiling", () => {
  const runtimeNames = [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
  ];

  it("declares at most one runtime dependency", () => {
    expect(runtimeNames.length).toBeLessThanOrEqual(1);
  });

  it("declares no runtime dependency inside the @cosyte scope", () => {
    expect(runtimeNames.filter((name) => name.startsWith("@cosyte/"))).toEqual([]);
  });

  it("keeps the toolchain out of the runtime dependencies", () => {
    for (const name of runtimeNames) {
      expect(name).not.toMatch(/^(tsup|vitest|eslint|typescript|prettier|@types\/)/);
    }
  });
});

// Criterion: any public entry point exercised with a date value writes nothing to
// stdout, stderr or disk, so a PHI-bearing value never leaves the process here. Both cases read the
// build, so they are skipped under Deno, where there is none (see `_helpers/runtime.ts`).
describe.skipIf(!READS_BUILD)("the package writes nothing", () => {
  const workingDirectory = mkdtempSync(path.join(os.tmpdir(), "cosyte-dates-no-write-"));

  afterAll(() => {
    rmSync(workingDirectory, { recursive: true, force: true });
  });

  const script = `
import * as api from '@cosyte/dates';

const parts = {
  year: 1988, month: 5, day: 7,
  hour: 13, minute: 45, second: 6, fraction: 0.25,
  offsetMinutes: 330,
};
const hostile = [
  null, undefined, 'not parts', 12345, new Date(0), [1988, 5, 7],
  { year: 88, month: 13, day: 40 },
  { year: 2025, month: 2, day: 29 },
  { year: Number.NaN },
  { year: 1988, day: 7 },
];

// Named entry points, happy path.
api.validateParts(parts);
api.isValidParts(parts);
api.assertValidParts(parts);
api.precisionOf(parts);
api.toISO(parts);
api.toTemporal(parts);
api.toZonedDateTime(parts);
api.toInstant(parts);

// Every exported callable, over the same value and over hostile input, so an
// entry point added later is exercised here without anyone remembering to.
for (const exported of Object.values(api)) {
  if (typeof exported !== 'function') continue;
  for (const value of [parts, ...hostile]) {
    try { exported(value); } catch { /* refusing is the point; it must still print nothing */ }
  }
}

// Every refusal path this package has, taken deliberately.
const refusals = [
  () => api.toTemporal({ year: 1988 }),
  () => api.toInstant({ year: 1988, month: 5, day: 7, hour: 1 }),
  () => api.toInstant({ year: 1988, month: 5, day: 7 }, { timeZone: 'UTC' }),
  () => api.toInstant({ year: 2024, month: 3, day: 10, hour: 2, minute: 30 }, { timeZone: 'America/New_York' }),
  () => api.toInstant({ year: 1988, month: 5, day: 7, hour: 1 }, { timeZone: 'Mars/Olympus_Mons' }),
  () => api.toISO({ year: 2025, month: 2, day: 29 }),
];
for (const refusal of refusals) {
  try { refusal(); } catch { /* expected */ }
}
`;

  it("writes nothing to stdout or stderr, on happy paths and on every refusal", () => {
    const before = readdirSync(workingDirectory, { recursive: true });
    const run = runBuiltPackageScript("no-output.mjs", script, { cwd: workingDirectory });
    const after = readdirSync(workingDirectory, { recursive: true });

    expect(run.stderr).toBe("");
    expect(run.stdout).toBe("");
    expect(run.status).toBe(0);
    expect(after).toEqual(before);
    expect(after).toEqual([]);
  });

  it("imports nothing that could write: no filesystem, process or network module", () => {
    const built = readFileSync(distEntry, "utf8");
    for (const forbidden of [
      "node:fs",
      "node:child_process",
      "node:http",
      "node:https",
      "node:net",
      "node:dgram",
      "node:worker_threads",
      "node:os",
      "node:path",
    ]) {
      expect(built).not.toContain(forbidden);
    }
    expect(built).not.toMatch(/\brequire\(['"](fs|child_process|net|http)['"]\)/);
    expect(built).not.toMatch(/\bconsole\s*\./);
    expect(built).not.toMatch(/process\s*\.\s*std(out|err)/);
  });
});

// Criterion: the manifest description and the README's one-line description are
// identical. The template makes the README the source of truth for both.
describe("the description has one source of truth", () => {
  it("matches the README one-line description exactly", () => {
    expect(manifest.description).toBe(oneLineDescription(readReadme()));
  });

  it("is a single line of real prose, not a placeholder", () => {
    expect(manifest.description).toBeDefined();
    expect(manifest.description).not.toContain("\n");
    expect((manifest.description ?? "").length).toBeGreaterThan(40);
    expect(manifest.description).not.toMatch(/pre-launch/i);
  });
});

// Criterion: the README carries every section the template marks REQUIRED, and
// its Status section makes the 0.1.0 claim in the template's words.
describe("the README against the house template", () => {
  const readme = readReadme();

  it("opens with the banner, the title and the tagline, in that order", () => {
    const lines = readme.split("\n");
    expect(lines[0]).toBe('<a href="https://cosyte.com">');
    expect(readme).toContain("cosyte-lockup-tile-on-dark-1200x300.png");
    expect(readme).toContain("cosyte-lockup-tile-on-light-1200x300.png");

    const titleIndex = lines.findIndex((line) => line.startsWith("# "));
    const taglineIndex = lines.findIndex((line) => line.startsWith("> "));
    expect(lines[titleIndex]).toBe("# @cosyte/dates");
    expect(taglineIndex).toBeGreaterThan(titleIndex);
    expect((lines[taglineIndex] ?? "").length).toBeLessThan(120);
  });

  it("carries the house set of four badges, in order", () => {
    const badges = readme
      .split("\n")
      .filter((line) => line.startsWith("[!["))
      .map((line) => /^\[!\[([^\]]*)\]/.exec(line)?.[1] ?? "");
    expect(badges).toEqual(["npm version", "CI", "License: MIT", "Node"]);
  });

  it.each([
    "Why this exists",
    "Status",
    "Install",
    "Usage",
    "PHI and safety",
    "Support",
    "Security",
    "Contributing",
    "License",
  ])('carries the REQUIRED section "%s"', (heading) => {
    expect(section(readme, heading).trim().length).toBeGreaterThan(0);
  });

  it("ends with the License section, naming the licence and the owner", () => {
    const headings = readme.split("\n").filter((line) => line.startsWith("## "));
    expect(headings.at(-1)).toBe("## License");
    expect(section(readme, "License")).toContain("MIT");
    expect(section(readme, "License")).toContain("Cosyte");
  });

  it("names the release line in the template words and names what is not covered", () => {
    const status = section(readme, "Status");
    // The release line, never a hand-typed exact version, which goes stale at the next release.
    expect(status).toMatch(/the 0\.1 line/i);
    expect(status).not.toMatch(/\b0\.1\.\d+\b/);
    // The template's own words, allowing only the sentence-initial capital.
    expect(status).toMatch(/the public API is settled and safe to depend on/i);
    expect(status).toContain("Not covered on the 0.1 line");
    expect(status).toMatch(
      /breaking\s+change\s+to\s+any\s+of\s+them\s+can\s+ship\s+in\s+a\s+patch/,
    );
    expect(status).toMatch(/pin\s+an\s+exact\s+version/);
    expect(status).not.toMatch(/never a patch/);
    expect(status).toMatch(/two-digit years/i);
    expect(status).not.toMatch(/^\s*\*\*Pre-launch\.\*\*\s*$/m);
  });

  it("says what it does with PHI and what the consumer still owns", () => {
    const phi = section(readme, "PHI and safety");
    expect(phi).toMatch(/writes nothing/i);
    expect(phi).toMatch(/retains nothing/i);
    expect(phi).toMatch(/consumer still owns/i);
  });

  it("states the install surface: manager, engine floor and module format", () => {
    const install = section(readme, "Install");
    // Every release is a patch, and a patch may carry a breaking change, so the example pins.
    expect(install).toContain("pnpm add --save-exact @cosyte/dates");
    // The support line: the floor engines declares, and the Node lines CI runs.
    expect(install).toContain("Node.js 22 or later, tested on 22, 24, and 26");
    expect(install).toContain("ESM");
  });
});
