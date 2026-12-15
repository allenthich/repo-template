import { readFileSync } from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { policyProblems, type PullRequest, SECTIONS } from "../.github/scripts/pr-policy.mts";

const TEMPLATE = readFileSync(
  path.resolve(import.meta.dirname, "../.github/pull_request_template.md"),
  "utf8",
);

const BODY = `## Problem

Blank names reach the greeting.

## Change

- Trim the name and fall back to a default.

## Result

| Before | After |
| ------ | ----- |
| Hello, . | Hello, world. |

## Verification

\`pnpm run check\` passes. Not checked: Windows.
`;

const problems = (overrides: Partial<PullRequest> = {}) =>
  policyProblems({
    title: "fix(greeting): handle blank names",
    body: BODY,
    headRef: "fix/blank-names",
    sameRepository: true,
    commits: [{ sha: "0123456789abcdef", message: "fix: handle blank names" }],
    ...overrides,
  });

describe("pull request title", () => {
  it.each([
    "feat: add a farewell",
    "fix(api/v1.2_beta-x): reject empty names",
    "refactor!: drop the sync API",
    "feat(core)!: rename greet",
  ])("accepts %j", (title) => {
    expect(problems({ title })).toEqual([]);
  });

  it.each([
    "",
    "Add a farewell",
    "Feat: add a farewell",
    "feature: add a farewell",
    "feat:add a farewell",
    "feat: ",
    "feat(): add a farewell",
    "feat(API): add a farewell",
    "WIP feat: add a farewell",
    "v1.2.3",
  ])("rejects %j", (title) => {
    expect(problems({ title })).toEqual([expect.stringContaining("not a Conventional Commit")]);
  });
});

describe("pull request body", () => {
  it("accepts a filled-in template, with either line ending", () => {
    expect(problems()).toEqual([]);
    expect(problems({ body: BODY.replaceAll("\n", "\r\n") })).toEqual([]);
  });

  it("rejects the untouched template, whose sections hold only comments and a blank table", () => {
    const empty = SECTIONS.map((name) => `The "## ${name}" section is empty.`);
    expect(problems({ body: TEMPLATE })).toEqual(empty);
    expect(problems({ body: TEMPLATE.replaceAll("\n", "\r\n") })).toEqual(empty);
  });

  it.each(SECTIONS)("rejects a body without the %s heading", (name) => {
    expect(problems({ body: BODY.replace(`## ${name}`, `### ${name}`) })).toEqual([
      `The body has no "## ${name}" heading.`,
    ]);
  });

  it("ignores headings inside comments and code blocks", () => {
    const rest = BODY.replace("## Problem", "## Other");
    for (const hidden of ["<!--\n## Problem\ntext\n-->", "```markdown\n## Problem\ntext\n```"])
      expect(problems({ body: `${hidden}\n${rest}` })).toEqual([
        'The body has no "## Problem" heading.',
      ]);
  });

  it("accepts a section that holds only a code block with a heading in it", () => {
    const body = BODY.replace(
      "Blank names reach the greeting.",
      "```markdown\n## Verification\n```",
    );
    expect(problems({ body })).toEqual([]);
  });
});

describe("release pull request", () => {
  const release = {
    title: "chore(main): release 1.2.3",
    body: ":robot: I have created a release",
    headRef: "release-please--branches--main",
  };

  it("needs no template body", () => {
    expect(problems(release)).toEqual([]);
  });

  it.each([
    ["a fork", { sameRepository: false }],
    ["another branch", { headRef: "fix/blank-names" }],
    ["another title", { title: "chore: tidy up" }],
  ])("is not exempt from %s", (_, overrides) => {
    expect(problems({ ...release, ...overrides })).toHaveLength(SECTIONS.length);
  });
});

describe("co-author trailers", () => {
  it.each([
    "Claude <noreply@anthropic.com>",
    "Claude Opus 5.5 (1M context) <noreply@anthropic.com>",
    "Claude Sonnet 5.5 <claude@example.com>",
    "Claude Code",
    "Codex <codex@openai.com>",
    "Copilot <175728472+Copilot@users.noreply.github.com>",
    "copilot-swe-agent[bot] <198982749+Copilot@users.noreply.github.com>",
    "Cursor Agent <cursoragent@cursor.com>",
    "Gemini CLI <gemini@example.com>",
    "devin-ai-integration[bot] <158243242+devin-ai-integration[bot]@users.noreply.github.com>",
    "aider (gpt-5) <aider@aider.chat>",
  ])("rejects %s in the body and in a commit", (author) => {
    const text = `Fix it.\n\nCo-Authored-By: ${author}`;
    expect(problems({ body: `${BODY}\n${text}` })).toEqual([
      expect.stringContaining("The body credits an AI co-author"),
    ]);
    expect(
      problems({ commits: [{ sha: "0123456789abcdef", message: text.toLowerCase() }] }),
    ).toEqual([expect.stringContaining("Commit 0123456 credits an AI co-author")]);
  });

  it.each([
    "Ada Lovelace <ada@example.com>",
    "Claude Dupont <claude.dupont@example.com>",
    "Devin Smith <devin@example.com>",
    "dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>",
  ])("accepts %s", (author) => {
    const message = `fix: handle blank names\n\nCo-authored-by: ${author}`;
    expect(problems({ commits: [{ sha: "0123456789abcdef", message }] })).toEqual([]);
  });

  it("accepts prose that mentions the trailer", () => {
    const body = `${BODY}\nCI rejects a \`Co-Authored-By: Claude\` trailer.`;
    expect(problems({ body })).toEqual([]);
  });

  it.each([
    "🤖 Generated with [Claude Code](https://claude.com/claude-code)",
    "Generated with Claude Code",
    "Generated by GitHub Copilot",
  ])("rejects AI attribution footer %j in the body and in a commit", (footer) => {
    expect(problems({ body: `${BODY}\n${footer}` })).toEqual([
      expect.stringContaining("The body contains AI attribution"),
    ]);
    expect(
      problems({ commits: [{ sha: "0123456789abcdef", message: `fix: x\n\n${footer}` }] }),
    ).toEqual([expect.stringContaining("Commit 0123456 contains AI attribution")]);
  });

  it("accepts prose that mentions generated files without an AI footer", () => {
    const body = `${BODY}\nGenerated with \`pnpm run build\`.`;
    expect(problems({ body })).toEqual([]);
  });
});
