# repo-template

A GitHub template repository in two layers: stack-agnostic governance (Markdown
files and `.github/`) and a minimal TypeScript starter on Node.js 26. See
[README.md](README.md) to use it and [CONTRIBUTING.md](CONTRIBUTING.md) to
develop it.

## Engineering mindset

- Prefer simple, obvious systems over clever machinery. Understand the real
  constraint first, then pick the smallest model that makes the right behavior
  unsurprising. Don't preserve complexity only because it exists.
- Channel both "measure twice, cut once" and YAGNI. Fight scope creep and honor
  the maintainer's intent in a minimal, realistic way.
- Prefer a check over a rule. When a type, lint rule, or test can enforce an
  invariant, add it there instead of adding prose here.
- Treat this document as strong defaults, not dogma. Maintainer instructions
  override anything here.
- **Escape hatch:** If a rule here fights the task in front of you, say so
  loudly and get human sign-off before you break it.

## Terminology

- **you** = the agent reading this file.
- **we / maintainers** = the engineers who maintain this repository.
- **domain** = `src/domain/`, pure code that does no I/O.
- **pack** = an optional, self-contained addition under `packs/`.

## Optional packs

Read a pack only when you adopt it. Nothing in `packs/` applies to this
repository's own code.

| Pack           | Read when you adopt it                                           |
| -------------- | ---------------------------------------------------------------- |
| Effect v4      | [packs/effect-v4/README.md](packs/effect-v4/README.md)           |
| Release Please | [packs/release-please/README.md](packs/release-please/README.md) |

## Ways to hurt yourself

1. **Killing processes by pattern.** Never run `pkill -f` or `pgrep | kill`, or
   kill a PID that you matched by name, path, or worktree. You can kill your own
   agent process or someone's local server. Stop only the PIDs that you started.
2. **Leaking client data or credentials.** Never commit a client name, a real
   account ID, or a secret. Use the placeholder IDs in `test/hygiene.test.ts`,
   and keep tests offline.
3. **Importing outward from the domain.** `src/domain/` imports only from
   itself. Pass I/O results in as arguments from an outer layer.
4. **Weakening a check to get a green run.** Fix the code instead. If the check
   is wrong, say why and get sign-off before you loosen it.
5. **Running a fork's code with a write token.** Keep pull request workflows on
   `pull_request`, never `pull_request_target`, and pin every action to a full
   commit SHA.
6. **Adding `CLAUDE.md` or `.nvmrc`.** Claude Code stops reading this file when
   `CLAUDE.md` exists, and `package.json` already sets the Node.js version.

## Hit every surface

The most common defect is a fix that works on the one path you tested. Before
you call non-trivial work done, check these surfaces and state which applied:

- **Reverse states:** Every way in needs a way out and a way to inspect the
  state, such as create and delete, or enable and disable.
- **With and without packs:** `pnpm run check` passes in this template and in a
  repository that deleted `packs/`.
- **Other stacks:** Governance files work in a repository with no
  `package.json`.

## Environment and verifying

- `package.json` sets the Node.js version (`engines` and `devEngines`) and the
  pnpm version (`packageManager`).
- Run `pnpm run check` before you call work done. It checks formatting, lint,
  types, and tests. Run `pnpm run fmt` to format.
- Run `actionlint` after you change a workflow.
- Put any `git worktree add` next to this repository, not in `/tmp`.
- Keep tests deterministic: use in-memory doubles, drain async work, and control
  time. Never sleep or poll.

## Pull requests and commits

- Never create a branch, commit, or pull request unless a maintainer asks.
- **Scope:** One request is one pull request. Split unrelated changes, not
  related ones. There is no line target. Above about 500 changed lines of
  non-test source (excluding tests, docs, lockfiles, fixtures, and generated
  files), say in `## Change` why it is one pull request and which files to read
  first.
- **Conventional Commits:** Use them for the pull request title and every
  commit, for example `feat(api): add a pagination cursor`.
- **No AI attribution:** Never add a `Co-Authored-By` trailer for an AI tool or
  any other AI attribution to a commit or pull request.
- **Body:** Fill in
  [the pull request template](.github/pull_request_template.md) so that a
  maintainer can accept or reject from the body alone. Aim for at most 250 words
  for a small fix and 400 for anything else.
  - `Problem`: one or two sentences.
  - `Change`: up to five short bullets on behavior and decisions. Don't narrate
    the diff.
  - `Result`: the most important section. Show a before and after table with
    screenshots or real output.
  - `Verification`: the exact commands and what you saw, then
    `Not checked: ...`.
  - Put long logs, transcripts, and audits in `<details>`. Put design rationale
    in a code comment or [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- **Review findings:** Verify each automated finding against the source. Fix
  real bugs, and decline scope growth with a written reason.

## Documentation

Most code changes need no doc update, because agents read the code.

- Before you add documentation, ask _what a maintainer would get wrong without
  it_. If the source answers that, leave it out.
- Don't list fields, routes, constants, or files that the source defines. Link
  to the source.
- Put a local, non-obvious invariant in a short comment next to the code. Put
  decisions that span components in `docs/`.
- When a decision changes, rewrite the outdated text. Don't append to it.
- Don't commit plans, research notes, or scratch files. Track work in issues.
- Follow the [Google docguide](https://google.github.io/styleguide/docguide/)
  for Markdown, READMEs, and documentation philosophy.
- Follow the
  [Google developer documentation style guide](https://developers.google.com/style/)
  for voice, tense, person, and sentence-case headings.
- Wrap prose at 80 characters, number lists with real numbers, and don't use
  `[TOC]`, which GitHub shows as literal text.

## Where code lives

- `src/domain/`: pure rules and types.
- `src/index.ts`: the entry point, where I/O starts.
- `test/hygiene.test.ts`: repository rules that other tools can't express.
- `.github/scripts/pr-policy.mts`: the pull request rules that CI enforces.
- `docs/ARCHITECTURE.md`: decisions and retired approaches.

## Taste

- Plain data and functions over wrapper frameworks or YAML.
- Inferred TypeScript types over redundant annotations, and no `any`.
- No comments by default. Add a short one only for a platform quirk, a library
  bug, or an invariant that the code can't express.
