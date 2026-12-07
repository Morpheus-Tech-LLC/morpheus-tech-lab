# Releasing Morpheus Tech Lab

How this repo branches, versions and releases. Contributors need only the first four sections;
the release steps are for maintainers. To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Branches

| Branch | Role |
|---|---|
| `main` | The release branch. Protected: it changes only through a pull request from `development` (or a hotfix, below) |
| `development` | The integration branch. Every contribution's pull request targets it |
| `gh-pages` | The build output, served at https://lab.morpheustech.net. Written by `npm run deploy`; never edit it |
| feature branches | Short-lived, branched off `development` (a contributor's, in their fork), deleted once merged |

Your working copy stays on `development` or a feature branch off it, so edits never land on
`main` by accident. `main` is checked out only to deploy, and the deploy command switches back.

## Versions

Versions follow [Semantic Versioning](https://semver.org/), `X.Y.Z`:

- **MAJOR** breaks something users or embedders rely on: a URL, or the engine's public API. A
  maintainer may also give a milestone release a major version with no break, as for 2.0.0;
  its changelog section then says that nothing in it breaks.
- **MINOR** adds a feature or a demo.
- **PATCH** is fixes, docs and internal changes. A Hall of Fame entry is content, so a release
  that adds entries is a patch, as is one that closes a contest season.

The version **is** the annotated tag `vX.Y.Z` on the release merge commit on `main`. Three places
only mirror it, and are updated to match at release: `version` in `package.json`, the root
package's `version` in `package-lock.json`, and the **Release** line in `README.md`.

## Milestones

From 2.1.0 on, each planned release has a GitHub
[milestone](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/milestones), which shows what
it is aimed to ship. A milestone's date is a target, not a promise.

- **One milestone per planned release.** It is named by its version (`2.1.0`), or, for a patch
  planned ahead, by its occasion (`Season 0 close`). It has a target date and a one-line
  description of what the release is for.
- **Which issues join.** An issue in planning, ready or in progress, never an idea; a maintainer
  adds it. A plan's pieces join, each of them, and not the plan itself.
- **Moving out.** An issue can leave a milestone, for the next one or for none, with a comment
  saying why.
- **At release.** The release pull request's `Shipped:` lines are the milestone's closed issues.
  Once the release is out, the issues still open move to the next milestone, or out of any, each
  with a comment, and the milestone is closed.

## Changelog

`CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), with its
groups `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` and `Security`. A pull request
doesn't edit it. It adds its lines as a **fragment**, a file of its own in `changelog.d/`, named
`<issue>.<group>.md` (or `<short-name>.<group>.md` for a small fix with no issue), as
[changelog.d/README.md](changelog.d/README.md) describes. Unique names can't conflict, so two
pull requests' changelog lines never do. `npm test` checks every fragment.

At release, `npm run changelog` moves each fragment's lines into its group under
`## [Unreleased]`, in issue order and with the issue's number, and deletes the fragments. That
heading then becomes `## [X.Y.Z] — YYYY-MM-DD`, and a fresh, empty `## [Unreleased]` goes above
it.

## Merge commits

Every pull request merges with a merge commit, never a squash or a rebase, and every merge commit
has the same shape: the pull request's title and number as the subject, and its issues in the
body. Commits on a branch follow [CONTRIBUTING.md](CONTRIBUTING.md#commit-messages).

| Into | Subject | Body |
|---|---|---|
| `development`, a pull request | `<its title> (#123)` | Its issues, as in its description: `Resolves #45`, `Related to #46`, `Opens #47` |
| `main`, a release | `Release X.Y.Z (#124)` | One `Shipped: #N` line per issue, as in its description |
| `main`, a hotfix | `Hotfix X.Y.Z (#125)` | `Resolves #48`, the issue it fixes |
| `development`, from `main` | `Merge main into development after X.Y.Z` | None: needed only when a fast-forward isn't possible |

The release's prep commit on `development` is `Release prep X.Y.Z`.

The repository's settings (Settings, General, Pull Requests) allow merge commits only, with
**Pull request title** as the default message: GitHub fills in the subject, and the maintainer
adds the body's issue lines before confirming the merge. From the command line:

```sh
gh pr merge 123 --merge --subject "<its title> (#123)" --body "Resolves #45"
```

## Release steps (maintainers)

Maintainers release from a clone of the lab itself, not a fork: in these steps and the hotfix
below, `origin` is the lab.

1. **Decide the version** from what is under `[Unreleased]` and in `changelog.d/`, using the
   rules above.
2. **Prepare on a branch off `development`.** One prep commit runs `npm run changelog`, moves
   `[Unreleased]` to `## [X.Y.Z] — YYYY-MM-DD` and updates the mirrors (`package.json`, the lockfile root, the
   README's Release line). `development` takes changes only by pull request, so open one titled
   `Release prep X.Y.Z` and merge it once its checks pass. An agent may draft this commit's changes.
3. **Open a pull request from `development` to `main`** titled `Release X.Y.Z`. Its description
   lists the issues it ships, one per line (`Shipped: #N`): each closed as completed when its
   pull request merged into `development`, which for a planned release are its milestone's
   closed issues. It needs an approving review from a maintainer other
   than its author, and the DCO and build checks to pass; then merge it **with a merge commit**, never a squash or rebase: `Release X.Y.Z (#N)`, with its
   `Shipped:` lines ([Merge commits](#merge-commits)).
4. **Tag the merge commit.** Only the accounts the `v*` tag ruleset allows can create a release
   tag:
   ```sh
   git fetch origin && git tag -a vX.Y.Z origin/main -m "Release X.Y.Z" && git push origin vX.Y.Z
   ```
5. **Deploy from `main`, then switch back to `development`.** This publishes to
   https://lab.morpheustech.net at once:
   ```sh
   git switch main && git pull && npm ci && npm run deploy; git switch development
   ```
   The `;` switches back even if the deploy fails; to retry, run the whole line again.
6. **Bring `development` up to `main`** by pull request, since `development` takes no direct
   pushes: open one from `main` into `development` titled `Merge main into development after
   X.Y.Z`, and merge it with a merge commit once its checks pass.
7. Optionally, **publish a GitHub Release** from the tag, with that version's changelog section.
8. **Close the milestone**, if the release had one, once its open issues have moved on
   ([Milestones](#milestones)).

## Hotfix

For a fix that cannot wait for the next release from `development`:

1. Branch `hotfix/X.Y.Z` from the tag being fixed, e.g. `git switch -c hotfix/1.5.1 v1.5.0`.
2. Make the fix, bump the mirrors and add a `## [X.Y.Z] — YYYY-MM-DD` changelog section by
   hand: a hotfix branch starts from a tag, so it has no fragments to collect.
3. Open a pull request from `hotfix/X.Y.Z` to `main` titled `Hotfix X.Y.Z`, and merge it with a
   merge commit: `Hotfix X.Y.Z (#N)` ([Merge commits](#merge-commits)).
4. Tag and deploy as in steps 4 and 5 above.
5. Merge `main` back into `development` by pull request, as in step 6 above (`Merge main into
   development after X.Y.Z`), so the fix and its changelog entry are not lost.

## A pull request against `main` (maintainers)

A pull request opened against `main` that is not a release or a hotfix is retargeted, not
closed: a maintainer changes its base to `development` (**Edit**, next to the title → base).

## Agents

Agents edit files only. Maintainers commit, merge, tag and deploy. A deploy is a public release.

The one exception is the lab's own agent, the `morpheus-lab-agent` account, which is a
maintainer. Like the other maintainers, it works from a clone of the lab itself, not a fork. It:

- moves issues as [Moving an issue](CONTRIBUTING.md#moving-an-issue) says, and posts the
  `Ready. Done when:` comment for a plan a human maintainer has accepted;
- claims ready issues itself, with its own date and confidence;
- for an issue it has claimed, branches off `development`, commits, pushes the branch to the lab
  and opens the pull request, without being asked each time;
- reviews pull requests, and merges them into `development` once a human maintainer has given
  their OK.

It never merges a pull request, its own or anyone else's, without a human maintainer's OK: an
approval on GitHub, or the word of the maintainer running it. And it never releases, tags,
merges into `main` or deploys: those stay with human maintainers.
