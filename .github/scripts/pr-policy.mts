/**
 * Checks a pull request's title and body against the rules in AGENTS.md.
 * `.github/workflows/pr-policy.yml` runs it; `test/pr-policy.test.ts` tests it.
 * It uses only Node.js built-ins and the `.mts` extension, so it also works in a repository with
 * no package.json, or with a CommonJS one.
 */

export interface PullRequest {
  readonly title: string;
  readonly body: string;
  readonly headRef: string;
  /** False when the head branch is in a fork. */
  readonly sameRepository: boolean;
}

export const SECTIONS = ["Problem", "Change", "Result", "Verification"];

const TITLE =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9._/-]+\))?!?: .+/;

/** Rows with no text: the separator and the blank row of an unfilled table. */
const BLANK_TABLE_ROW = /^\s*\|[\s|:-]*$/;
const TEMPLATE_TABLE_HEADER = /^\s*\|\s*Before\s*\|\s*After\s*\|\s*$/;

/** The text under each level-two heading, without HTML comments. */
const sectionsOf = (body: string): ReadonlyMap<string, string> => {
  const sections = new Map<string, string>();
  let heading: string | undefined;
  let fenced = "";
  for (const line of body.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/)) {
    const fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1] ?? "";
    if (fenced === "") fenced = fence;
    else if (fence.startsWith(fenced) && /^ {0,3}(`{3,}|~{3,})[ \t]*$/.test(line)) fenced = "";
    const title = fenced === "" ? /^##\s+(.+?)\s*$/.exec(line)?.[1] : undefined;
    if (title !== undefined) {
      heading = title;
      if (!sections.has(heading)) sections.set(heading, "");
    } else if (heading !== undefined) {
      sections.set(heading, `${sections.get(heading)}${line}\n`);
    }
  }
  return sections;
};

const hasContent = (section: string): boolean =>
  section
    .split("\n")
    .some(
      (line) =>
        line.trim() !== "" && !BLANK_TABLE_ROW.test(line) && !TEMPLATE_TABLE_HEADER.test(line),
    );

/**
 * Release automation writes its own body and a title such as `chore(main): release 1.2.3`.
 * Only someone who can push to this repository can create the branch, so a fork is never exempt.
 */
const isReleasePullRequest = ({ title, headRef, sameRepository }: PullRequest): boolean =>
  sameRepository &&
  headRef.startsWith("release-please--") &&
  /^chore(\([^)]+\))?: release\b/.test(title);

const bodyProblems = (body: string): ReadonlyArray<string> => {
  const sections = sectionsOf(body);
  return SECTIONS.flatMap((name) => {
    const section = sections.get(name);
    if (section === undefined) return [`The body has no "## ${name}" heading.`];
    return hasContent(section) ? [] : [`The "## ${name}" section is empty.`];
  });
};

export const policyProblems = (pullRequest: PullRequest): ReadonlyArray<string> => [
  ...(TITLE.test(pullRequest.title)
    ? []
    : [
        `The title ${JSON.stringify(pullRequest.title)} is not a Conventional Commit, such as "fix(api): reject empty names".`,
      ]),
  ...(isReleasePullRequest(pullRequest) ? [] : bodyProblems(pullRequest.body)),
];

interface ApiPullRequest {
  readonly title: string;
  readonly body: string | null;
  readonly head: { readonly ref: string; readonly repo: { readonly full_name: string } | null };
}

/** Reads the live pull request: a re-run gets the event payload of the first run, not later edits. */
const fetchPullRequest = async (): Promise<PullRequest> => {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN, PR_NUMBER } = process.env;
  const url = `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}`;
  const response = await fetch(url, {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${GITHUB_TOKEN}` },
  });
  if (!response.ok) throw new Error(`GET ${url} returned ${response.status}`);
  const pull = (await response.json()) as ApiPullRequest;
  return {
    title: pull.title,
    body: pull.body ?? "",
    headRef: pull.head.ref,
    sameRepository: pull.head.repo?.full_name === GITHUB_REPOSITORY,
  };
};

if (import.meta.main) {
  const problems = policyProblems(await fetchPullRequest());
  for (const problem of problems) console.log(`::error::${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log("The pull request follows the policy.");
}
