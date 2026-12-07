# Changelog fragments

A pull request doesn't edit `CHANGELOG.md`. It adds its changelog lines here, in a file of its
own, so two pull requests' lines never conflict. At release, `npm run changelog` moves every
fragment into `## [Unreleased]` in `CHANGELOG.md` and deletes it.

**The name** is `<issue>.<group>.md`, for example `97.changed.md`, where `<group>` is one of
`added`, `changed`, `deprecated`, `removed`, `fixed` or `security`. A small fix with no issue,
such as a typo, uses a short name instead of the number: `typo-in-manual.fixed.md`. A change
that belongs in two groups has a fragment for each.

**The text** is one or more bullets, written for a reader of the release notes. Each starts with
`- `; to wrap a long one, continue it on lines indented by two spaces. No blank lines.

```md
- Explore's Seed section offers two ready-made seeds, Cube10 and Spreading noise, beside the
  shapes and seed files.
```

The script adds the issue number, ` (#97)`, before each bullet's closing full stop. To put it
somewhere that reads better, write it yourself, and the script leaves it alone.

`npm run changelog -- --check` checks the fragments without changing anything; `npm test` runs
the same check.
