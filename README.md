# repo-template

repo-template is a starting point for repositories that maintainers and AI
agents edit together. It gives you written rules for both, and checks that
enforce those rules in CI.

The template is maintained and ready to use. To report a problem or ask a
question, open an issue in this repository.

## What you get

The template has two layers and a set of optional packs:

| Part                  | What it contains                                                       | Use it when                    |
| --------------------- | ---------------------------------------------------------------------- | ------------------------------ |
| Layer 1: governance   | `AGENTS.md`, contributor docs, pull request template, PR policy checks | You want it in any stack       |
| Layer 2: TypeScript   | Formatter, linter, type checker, tests, repository hygiene tests, CI   | You write TypeScript           |
| [Effect v4][effect]   | Diagnostics and coding rules for Effect                                | You build on Effect            |
| [Release Please][rel] | Automated versions, changelog, and GitHub releases                     | You publish versioned software |

[effect]: packs/effect-v4/README.md
[rel]: packs/release-please/README.md

## Start a new repository

You need Node.js 26, pnpm, and the [GitHub CLI](https://cli.github.com/).

1. Create a repository from the template:

   ```shell
   gh repo create my-project --template allenthich/repo-template \
     --private --clone
   cd my-project
   ```

2. Install the dependencies, run every check, and run the sample program:

   ```shell
   pnpm install
   pnpm run check
   node src/index.ts Ada
   ```

   The program prints `Hello, Ada.`

3. Configure GitHub as described in
   [Configure the GitHub repository](docs/RETROFIT.md#configure-the-github-repository).

4. If you need a pack, follow its README to copy it into place.

5. Delete the parts that only the template needs:

   ```shell
   rm -rf packs docs/RETROFIT.md
   ```

   Also delete the "Optional packs" section, the "pack" term, and the "With and
   without packs" and "Other stacks" items from `AGENTS.md`.

6. Make the repository yours:

   - Replace this README with your own.
   - Update the name and description in `package.json`.
   - Update the introduction and "Where code lives" in `AGENTS.md`.
   - Replace the project name in `CONTRIBUTING.md`.
   - Rewrite `docs/ARCHITECTURE.md` for your project.
   - Update the copyright holder in `LICENSE`, or replace the license.
   - Set `FORBIDDEN_NAMES` in `test/hygiene.test.ts` to the names that must
     never appear in your repository.

7. Run `pnpm run check` again, and open your first pull request. It also
   confirms that the required checks report.

## Adopt the standard in an existing repository

Follow [docs/RETROFIT.md](docs/RETROFIT.md). It splits the work into three pull
requests, so you can stop after governance if your project isn't TypeScript.

## Contribute to the template

See [CONTRIBUTING.md](CONTRIBUTING.md) to develop and check the template, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the reasons behind it.

## License

repo-template is available under the [MIT License](LICENSE).
