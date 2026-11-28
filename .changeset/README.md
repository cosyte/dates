# Changesets

This folder is managed by [Changesets](https://github.com/changesets/changesets). Changesets drives
the **version bump**, the **changelog** and the **publish** for `@cosyte/dates`. `config.json` names
a `changelog` generator, so the release writes its own version heading into `CHANGELOG.md` and
**your changeset summary is the entry a reader sees there**. Write it for a consumer, and do not
hand-edit `CHANGELOG.md`: it is generated output.

Create one with:

```bash
pnpm changeset
```

## Which bump to pick

Every changeset is a **`patch`**, whatever it carries: a fix, an addition, or a breaking change.
Choose `patch` at the prompt, and never `minor` or `major`.

Add a changeset for a change to anything in the npm tarball: `src/`, `README.md`, or a
`package.json` field npm shows. A change to `docs-content/`, tests, CI, or scripts gets none, and
never write an empty changeset (`changeset add --empty`).

A change a caller must act on has a paragraph that opens `What a caller must change:` and says what
to edit. A change that needs nothing from callers carries no marker at all. Renaming or removing an
issue code is a change a caller must act on; adding one is not.

## Writing the summary

The opening sentence becomes the bullet in the GitHub release, and the shared release tooling
refuses the release, rather than trimming it, when that sentence does not fit. So:

- **Open with one complete, short sentence** saying what changed for a reader. Put the detail in the
  paragraphs after it.
- **No internal bookkeeping**: no item identifiers, no plan or phase names, no decision-record
  numbers. The release tooling refuses them.
- **No heading at the start of a line.** Continuation lines are indented under the entry's bullet, so
  a `##` line becomes a real heading inside the release section once published. Use an inline code
  span instead.
