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
