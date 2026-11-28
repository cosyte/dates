# @cosyte/dates

A small TypeScript library, published to npm as `@cosyte/dates`, that validates and converts the
date parts the `@cosyte/*` parsers return. It is tooling beside the parsers, not a parser: ESM only,
Node 22 or later, one runtime dependency (`temporal-polyfill`). Code is in `src/`, tests in `test/`,
runnable programs in `examples/`, and the docs.cosyte.com pages in `docs-content/`.

@AGENTS.md

## Gate

The gate is `## The gate` in `AGENTS.md`, in CI's order. Run it from the repo root after `git add`,
with pnpm 10.34.5 (the `packageManager` pin) first on PATH. Which checks block a merge is in the
ruleset: `gh api repos/cosyte/dates/rules/branches/main`. `.github/CI.md` explains each workflow.

## Hazard

The values this package handles carry PHI: dates of birth, admission times, result times. A wrong
conversion does not fail. It moves a date of birth by a day or puts one clinical event before
another, and nothing throws. That is why nothing here adds a component the value did not state,
falls back to the host zone or to UTC, or rounds: where a conversion would have to guess, it refuses
with a named error. `pnpm run test:tz` runs the suite under two host zones to prove the host zone
changes nothing.

## Rules

- Read a `fraction` only through `src/fraction.ts`, from its decimal digits, never as
  `fraction * 1e9`: that rendered 0.999999999999 s as `.1` with nothing thrown (PR #4).
- Decide a skipped or repeated local time by comparing the zone's `earlier` and `later` results,
  never by relabelling a thrown error: a fixed-offset zone was told it had a transition (PR #4).
- Never set `version` in `package.json` or a `## <version>` in `CHANGELOG.md` by hand; changesets
  and the release write both. A hand-set 0.1.0 could never publish (PR #7).
- Keep `.cosyte-release-tooling/**` in the `eslint.config.js` ignores: the release workflow checks
  shared tooling out inside the tree, and `pnpm run lint` linting it failed a release run on main
  (PR #7).
- Never add `pull_request:` to `.github/workflows/scorecard.yml`: the action refuses any ref but
  the default branch (measured 2026-08-29, `.github/CI.md`).
