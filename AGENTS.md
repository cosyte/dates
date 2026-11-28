# AGENTS.md

`@cosyte/dates` validates and converts the date parts the `@cosyte/*` healthcare parsers return,
without adding precision or guessing a zone. It is TypeScript, ESM only, published to npm under MIT.
The published package runs on Node.js 22 or later (tested on 22, 24, and 26). Code is in `src/`,
tests in `test/`, runnable programs in `examples/`, and the docs.cosyte.com pages in
`docs-content/`.

## Build and test

Use Node.js 22.22.2 or later (the floor of the shared build tools in `@cosyte/process`) and the
pnpm that `packageManager` in `package.json` pins (10.34.5), first on PATH: run
`corepack enable pnpm --install-directory <dir>` and put `<dir>` first on `PATH`. `corepack pnpm`
is not enough, because `pnpm attw` and the tests start a bare `pnpm`.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

## The gate

Run these from the repository root, after `git add` (the dash and internal-reference gates read
tracked files only). They are CI's checks in CI's order: the `verify` job in
`.github/workflows/ci.yml` first, then the jobs beside it there, then the gate workflows. CI runs
`verify` on Node.js 22, 24, and 26 on Linux, Windows, and macOS, and the suite again under Bun and
Deno.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm attw
pnpm examples
pnpm typecheck
pnpm lint
pnpm format:check
pnpm phi-scan
pnpm test
pnpm test:coverage
pnpm test:tz
pnpm check:no-emdash
pnpm check:readme
pnpm check:claude-card
pnpm check:catalog
pnpm check:process
pnpm check:docs-content
pnpm check:docs-reference
pnpm quality:check --base origin/main
pnpm mutate changed --base origin/main && pnpm quality:mutation --base origin/main
actionlint
pnpm test:perf
pnpm check:no-internal-refs
```

- `pnpm quality:check` reads the coverage report, so run it after `pnpm test:coverage`.
- `actionlint` is not installed by `pnpm install`; CI installs a pinned release of it.
- `release/public-api.json` records the export surface of the built declarations, and `pnpm test`
  fails when a fresh build differs from it. After a change to an export that you intend, run
  `pnpm build`, then `pnpm api-surface --write`, and review the diff.
- `check:docs-reference` fails when `docs-content/api/` differs from what the TSDoc in `src/`
  generates: run `pnpm docs:reference` and commit the pages it writes.
- `pnpm test:tz` sets `TZ` in POSIX shell syntax. On Windows, run `pnpm test` once with `TZ=UTC`
  and once with `TZ=Pacific/Kiritimati` instead, as CI does.

## Rules

- Synthetic data only. Dates of birth and clinical timestamps are patient data: never put a real
  patient's data in a test, a fixture, an example, an issue, a log, or a commit. `pnpm install`
  sets up a pre-commit hook that runs `pnpm phi-scan --staged`, and CI runs `pnpm phi-scan` over
  the whole tree.
- A change to anything in the npm tarball carries a changeset (`pnpm changeset`);
  `.changeset/README.md` says when and how.
- No em or en dashes anywhere, commit messages included.
- Explanation of how something works (the date-parts contract, zones, precision, the testing
  techniques, the benchmarks) belongs in `docs-content/`, not here.

## Contributing

`CLAUDE.md` holds the rules that bind changes here and the failure behind each. Contributions follow
the organization's [contributing guide](https://github.com/cosyte/.github/blob/main/CONTRIBUTING.md).
