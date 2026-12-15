# Retrofit an existing repository

This guide adds the template's two layers to a repository that already has code.
It uses three pull requests, so each one stays reviewable and useful alone. If
your project isn't TypeScript, stop after the first one and configure GitHub.

The commands assume that the template is checked out next to your repository, at
`../repo-template`.

## Pull request 1: add governance

Land this on the default branch first. GitHub fills in new pull requests from
the template on the default branch only, and agents read the `AGENTS.md` in the
branch that they check out.

1. Copy the stack-agnostic files:

   ```shell
   mkdir -p .github/workflows .github/scripts
   cp ../repo-template/{AGENTS,CONTRIBUTING,SECURITY}.md .
   cp ../repo-template/.github/pull_request_template.md .github/
   cp ../repo-template/.github/workflows/pr-policy.yml .github/workflows/
   cp ../repo-template/.github/scripts/pr-policy.mts .github/scripts/
   ```

   If one of these files already exists, merge the two by hand.

2. Adapt `AGENTS.md`. Replace the introduction, the terms, the commands under
   "Environment and verifying", and "Where code lives". Delete "Optional packs"
   and any rule that doesn't apply.

3. Move rules from agent memory, wikis, and `CLAUDE.md` into `AGENTS.md`, then
   delete the originals.

4. Adapt the commands in `CONTRIBUTING.md` to your project.

The policy check applies to bots too. If Dependabot or Renovate opens pull
requests, set its commit prefix to a Conventional Commits type. Then decide
whether to exempt its branches from the body check in `pr-policy.mts`.

## Pull request 2: add tooling

Make three commits, so that a reviewer can read the first and the last and skip
the one in the middle:

1. **Add the config.** Copy `.oxfmtrc.json`, `.oxlintrc.json`, `tsconfig.json`,
   `vitest.config.ts`, and `pnpm-workspace.yaml`. Copy the scripts, engines, and
   development dependencies from `package.json`. Set the `include` list in
   `tsconfig.json` to your folders. Don't change application source.
2. **Format the code.** Run `pnpm run fmt` and commit only its output.
3. **Fix the findings.** Fix what `pnpm run lint` and `pnpm run typecheck`
   report. If you turn off a rule, say why in a comment or in
   `docs/ARCHITECTURE.md`.

Merge this pull request with a rebase merge, so that the formatting commit stays
separate on the default branch. In the next pull request, add that commit's SHA
to `.git-blame-ignore-revs`, and GitHub's blame view skips it.

You can keep an older Node.js version or another package manager. Change
`engines`, `devEngines`, `packageManager`, and the install steps in `ci.yml`
together.

## Pull request 3: add hygiene tests and the CI gate

1. Copy `test/hygiene.test.ts`, `test/pr-policy.test.ts`, and
   `.github/workflows/ci.yml`.
2. Set `FORBIDDEN_NAMES` to the names that must never appear in the repository.
3. Point the import boundary test at your innermost layer. If you have no such
   layer, delete that test.
4. If you already have CI jobs, move them into `ci.yml` and add each one to
   `needs` in the `CI gate` job.
5. Run `pnpm run check`, and fix what it finds.

Write `docs/ARCHITECTURE.md` only when you have a constraint that a maintainer
would otherwise get wrong.

## Configure the GitHub repository

Do this after you merge the last pull request that you plan to adopt, because
step 1 turns off the rebase merge that pull request 2 uses. You need admin
access.

1. Allow only squash merges, use the pull request title as the commit message,
   and delete merged branches:

   ```shell
   gh api --method PATCH 'repos/{owner}/{repo}' \
     -F allow_squash_merge=true \
     -F allow_merge_commit=false \
     -F allow_rebase_merge=false \
     -F delete_branch_on_merge=true \
     -f squash_merge_commit_title=PR_TITLE \
     -f squash_merge_commit_message=BLANK
   ```

   GitHub's default title setting uses the commit message instead when a pull
   request has one commit, so an unchecked message can reach `main`.

2. In **Settings > Rules > Rulesets**, create an active branch ruleset for the
   default branch:

   - Require a pull request before merging. If the repository has more than one
     maintainer, require an approval.
   - Require these status checks: `CI gate`, `Validate pull request`, and
     `Lint workflows`. If you adopted only governance, leave out `CI gate`.
   - Block force pushes and restrict deletions.

   GitHub doesn't enforce rulesets in a private repository on the Free plan.

3. In **Settings > Actions > General**, set the default workflow permissions to
   read-only.

4. In **Settings > Advanced Security**, turn on private vulnerability reporting
   and secret scanning if your plan includes them. `SECURITY.md` depends on
   private vulnerability reporting. If you can't turn it on, name another
   private contact there.

## Check the result

1. Open a draft pull request with an empty body. `Validate pull request` fails
   and names the four sections.
2. Fill in the body. The check runs again and passes.
3. Confirm that the merge button waits for the required checks.

## See also

- [Architecture](ARCHITECTURE.md): the reasons behind each check.
- [GitHub rulesets][rulesets]: every rule that you can add to a branch.

[rulesets]: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
