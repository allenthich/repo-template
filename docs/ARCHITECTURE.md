# Architecture

This document explains how repo-template is built and why. When a decision
changes, rewrite the section that covers it instead of adding a new entry.

## Layers and packs

| Part    | Where it lives                                       | Depends on                |
| ------- | ---------------------------------------------------- | ------------------------- |
| Layer 1 | Root Markdown files, `docs/`, PR template, PR policy | Git and GitHub            |
| Layer 2 | `package.json`, tool configs, `src/`, `test/`, CI    | Layer 1, Node.js, pnpm    |
| Packs   | `packs/<name>/`                                      | Layer 2, when you copy it |

Dependencies point one way. Layer 1 works in a repository with no
`package.json`, which is why `.github/scripts/pr-policy.mts` uses only Node.js
built-ins. Layer 2 doesn't know about any pack.

A pack is inert until you copy it. Root files never include a pack's rules or
dependencies, because agents load `AGENTS.md` in every session and would follow
rules for tools that the project doesn't use. `AGENTS.md` carries only a pointer
to each pack, and `test/hygiene.test.ts` enforces this.

## Key decisions

### One source of truth for each rule

A rule lives in one committed file, and other files link to it. A rule that a
tool can check lives in that tool's config or in a test, so it holds even when
nobody reads the prose.

Copies between repositories are independent. After you create a repository from
the template, you own every file and can change it.

### Hygiene tests instead of lint plugins

`test/hygiene.test.ts` holds the rules that the standard tools can't express,
such as import boundaries and pinned actions. They are Vitest tests because you
can read, debug, and change them without learning a plugin API. Each checker has
tests of its own, so a checker that stops matching anything fails.

The import check uses the TypeScript parser, and the workflow check uses the
`yaml` parser. Regular expressions miss valid syntax in both formats.

### Runtime version in `package.json`

`package.json` sets the Node.js version in `engines` and `devEngines`, and the
pnpm version in `packageManager`. An `.nvmrc` file would be a copy in another
file that drifts. CI repeats only the major version, in `node-version`.

Keep both Node.js fields equal, because different tools read them. npm and some
version managers read `devEngines`. pnpm 10 ignores it and checks `engines`, but
only when `engineStrict` is on, so `pnpm-workspace.yaml` turns it on.

### `AGENTS.md` without `CLAUDE.md`

`AGENTS.md` is the one file of agent instructions. Claude Code 2.1.277 and later
reads it when no `CLAUDE.md` exists, so a copy or symlink adds nothing and can
drift.

### One required CI check

Branch protection requires `CI gate`, not the jobs behind it. The gate runs even
when a job fails or is skipped, and passes only if every job in `needs`
succeeds. You can rename, split, or add jobs without editing branch protection.

### Pull request policy in its own workflow

`pr-policy.yml` runs on every target branch and again when someone edits the
title or body. CI runs only for `main` and doesn't repeat for an edit.

`pr-policy.mts` checks that the title is a Conventional Commit and that the four
template sections have content. A template alone doesn't hold: pull requests
drift to their own headings. The policy doesn't read commit messages, because a
squash merge keeps only the title.

The script replaces `commitlint`, which can't check the template sections and
needs a `package.json` and a lockfile. The rule against AI attribution stays in
`AGENTS.md` only, because a check needs a list of tool names that goes stale.

The policy runs on `pull_request`, so a pull request can change the script that
checks it. That is acceptable: the token is read-only, and a reviewer sees the
change. `pull_request_target` closes that gap but exposes a write token to
forks.

## Retired approaches

Don't reintroduce these without a new constraint that justifies the cost:

- **Repository rules in private agent memory.** Other maintainers and agents
  can't see them, and they outlive the rule. Committed files replace them.
- **Numbered decision logs.** Readers had to replay old entries to learn the
  present design. This document replaces them.
- **Wrapper linter stacks,** such as `ultracite` and `vite-plus`. They hid the
  real config and delayed upgrades. `oxlint` and `oxfmt` run directly.
- **Subtree sync between repositories.** Shared files drifted anyway, and each
  sync caused conflicts. Independent copies replace it.
- **Lazy `1.` numbering and `[TOC]`.** Repeated `1.` markers are hard to follow
  in source and diffs, and GitHub shows `[TOC]` as literal text. Real numbers
  and GitHub's outline menu replace them.

## See also

- [Conventional Commits](https://www.conventionalcommits.org/): the title format
  that the policy checks.
- [Secure use of GitHub Actions][secure-use]: the reasons to pin actions and
  limit tokens.

[secure-use]: https://docs.github.com/en/actions/reference/security/secure-use
