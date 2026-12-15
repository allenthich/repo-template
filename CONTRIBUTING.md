# Contributing to repo-template

This guide shows you how to build and check repo-template on your machine. For
coding rules and invariants, see [AGENTS.md](AGENTS.md). They apply to people
and agents alike.

## Set up your environment

You need Node.js 26 and pnpm. `package.json` sets both versions. If you use
Corepack, it installs the right pnpm for you.

```shell
pnpm install
pnpm run check
```

`pnpm run check` is the same command that CI runs. To fix formatting, run
`pnpm run fmt`.

To change a workflow, also install
[actionlint](https://github.com/rhysd/actionlint) and run `actionlint`.

## Open a pull request

1. Keep one request to one pull request. For the scope rules, see
   [Pull requests and commits](AGENTS.md#pull-requests-and-commits).
2. Use a [Conventional Commits](https://www.conventionalcommits.org/) title. It
   becomes the commit message on `main`.
3. Fill in all four sections of the
   [pull request template](.github/pull_request_template.md) with what you saw.
4. Wait for `CI gate`, `Validate pull request`, and `Lint workflows` to pass.

If `Validate pull request` fails, its log lists each problem. Edit the title or
body, and the check runs again.

## Report a vulnerability

Don't open a public issue. Follow [SECURITY.md](SECURITY.md).
