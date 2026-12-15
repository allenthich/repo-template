# Release Please pack

This pack automates versions, `CHANGELOG.md`, and GitHub releases with
[Release Please](https://github.com/googleapis/release-please). It reads the
Conventional Commits on `main` and keeps a release pull request open. When you
merge that pull request, it creates the tag and the GitHub release, and then the
publish job runs.

## Install the Release Please pack

Run these steps from the repository root, before you delete `packs/`.

1. Copy the files:

   ```shell
   cp packs/release-please/release.yml .github/workflows/
   cp packs/release-please/release-please-config.json .
   cp packs/release-please/.release-please-manifest.json .
   ```

2. Set the starting version:

   - For a project with no release, keep `0.0.0` in both the manifest and
     `package.json`. The first release is `0.1.0`.
   - For a project with releases, set the manifest to the latest released
     version. If your tags aren't in the form `v1.2.3`, also change the tag
     options in `release-please-config.json`.

3. Keep `CHANGELOG.md` in `ignorePatterns` in `.oxfmtrc.json`. Release Please
   writes that file in its own format, so the formatting check fails on the
   release pull request without this entry.

4. Replace the last step of the `publish` job in `release.yml`. The example
   attaches the packed package to the GitHub release.

5. Add this section to `CONTRIBUTING.md`:

   ```markdown
   ## Cut a release

   Release Please keeps a release pull request open with the next version and
   changelog. To publish, merge that pull request. Don't edit versions,
   `CHANGELOG.md`, or `.release-please-manifest.json` by hand.
   ```

## Configure GitHub for Release Please

1. Make squash merges use the pull request title. Release Please reads the
   commits on `main`, and the policy check validates only the title:

   ```shell
   gh api --method PATCH 'repos/{owner}/{repo}' \
     -F allow_squash_merge=true \
     -F allow_merge_commit=false \
     -F allow_rebase_merge=false \
     -f squash_merge_commit_title=PR_TITLE \
     -f squash_merge_commit_message=BLANK
   ```

2. In **Settings > Actions > General**, select **Allow GitHub Actions to create
   and approve pull requests**. Without it, `GITHUB_TOKEN` can't open the
   release pull request.

3. If `main` has required checks, create a fine-grained personal access token
   for this repository. Give it read and write access to contents, issues, and
   pull requests, and save it as the `RELEASE_TOKEN` Actions secret.

   GitHub doesn't start workflows for a pull request that `GITHUB_TOKEN` opens.
   Without `RELEASE_TOKEN`, the required checks never report. To start them by
   hand, close and reopen the release pull request.

## Choose the version with the title

| Pull request title          | Below 1.0.0    | From 1.0.0     |
| --------------------------- | -------------- | -------------- |
| `fix: ...`                  | Patch          | Patch          |
| `feat: ...`                 | Minor          | Minor          |
| `feat!: ...` or `fix!: ...` | Minor          | Major          |
| `docs: ...`, `ci: ...`      | No new release | No new release |

Mark a breaking change with `!` in the title. A `BREAKING CHANGE` footer in the
pull request body has no effect, because the squash commit keeps only the title.

`.github/scripts/pr-policy.mts` already accepts the release pull request without
the four template sections.
