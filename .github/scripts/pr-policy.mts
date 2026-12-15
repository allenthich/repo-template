/**
 * Checks a pull request's title, body, and commits against the rules in AGENTS.md.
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
  readonly commits: ReadonlyArray<{ readonly sha: string; readonly message: string }>;
}

export const SECTIONS = ["Problem", "Change", "Result", "Verification"];

const TITLE =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9._/-]+\))?!?: .+/;

/** Rows with no text: the separator and the blank row of an unfilled table. */
const BLANK_TABLE_ROW = /^\s*\|[\s|:-]*$/;
const TEMPLATE_TABLE_HEADER = /^\s*\|\s*Before\s*\|\s*After\s*\|\s*$/;

/** Matches a whole co-author, so a person named Claude Dupont is not mistaken for a tool. */
const AI_CO_AUTHOR = [
  /@(?:[\w-]+\.)*(?:anthropic\.com|openai\.com|cursor\.com|devin\.ai|aider\.chat)>/i,
  /(?:claude|codex|copilot|cursor|devin|gemini|jules)[\w-]*\[bot\]/i,
  /^claude(?:\s*\(.*\)|\s+(?:code|fable|opus|sonnet|haiku|\d).*?)?\s*(?:<|$)/i,
  /^(?:(?:github\s+)?copilot|(?:openai\s+)?codex|chatgpt|gpt-\S+|cursor(?:\s+agent)?|devin\s+ai|(?:google\s+)?gemini(?:\s+(?:cli|code assist|\d).*?)?|aider(?:\s*\(.*\))?)\s*(?:<|$)/i,
];

/** Matches standalone AI attribution footers such as Claude Code's default PR footer. */
const AI_ATTRIBUTION_LINE =
  /^[ \t]*(?:🤖[ \t]*)?generated\s+(?:with|by)\s+\[?(?:claude(?:\s+code)?|(?:openai\s+)?codex|chatgpt|(?:github\s+)?copilot|cursor(?:\s+agent)?|(?:google\s+)?gemini|devin|aider)\b.*$/gim;

const aiCoAuthors = (text: string): ReadonlyArray<string> =>
  [...text.matchAll(/^[ \t]*co-authored-by:[ \t]*(.+)$/gim)]
    .map(([, author = ""]) => author.trim())
    .filter((author) => AI_CO_AUTHOR.some((pattern) => pattern.test(author)));

const aiAttributionLines = (text: string): ReadonlyArray<string> =>
  [...text.matchAll(AI_ATTRIBUTION_LINE)].map(([line]) => line.trim());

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
  ...aiCoAuthors(pullRequest.body).map(
    (author) => `The body credits an AI co-author: ${JSON.stringify(author)}.`,
  ),
  ...aiAttributionLines(pullRequest.body).map(
    (line) => `The body contains AI attribution: ${JSON.stringify(line)}.`,
  ),
  ...pullRequest.commits.flatMap(({ sha, message }) => [
    ...aiCoAuthors(message).map(
      (author) => `Commit ${sha.slice(0, 7)} credits an AI co-author: ${JSON.stringify(author)}.`,
    ),
    ...aiAttributionLines(message).map(
      (line) => `Commit ${sha.slice(0, 7)} contains AI attribution: ${JSON.stringify(line)}.`,
    ),
  ]),
];

interface ApiPullRequest {
  readonly title: string;
  readonly body: string | null;
  readonly commits: number;
  readonly head: { readonly ref: string; readonly repo: { readonly full_name: string } | null };
}

interface ApiCommit {
  readonly sha: string;
  readonly commit: { readonly message: string };
}

/** Reads the live pull request: a re-run gets the event payload of the first run, not later edits. */
const fetchPullRequest = async (): Promise<PullRequest> => {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN, PR_NUMBER } = process.env;
  const get = async (path: string): Promise<unknown> => {
    const url = `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}${path}`;
    const response = await fetch(url, {
      headers: { accept: "application/vnd.github+json", authorization: `Bearer ${GITHUB_TOKEN}` },
    });
    if (!response.ok) throw new Error(`GET ${url} returned ${response.status}`);
    return response.json();
  };

  const pull = (await get("")) as ApiPullRequest;
  const commits: Array<ApiCommit> = [];
  for (let page = 1; commits.length < pull.commits; page++) {
    const batch = (await get(`/commits?per_page=100&page=${page}`)) as ReadonlyArray<ApiCommit>;
    // GitHub lists at most 250 commits. Fail instead of passing commits nobody checked.
    if (batch.length === 0)
      throw new Error(`GitHub listed ${commits.length} of ${pull.commits} commits; squash some.`);
    commits.push(...batch);
  }
  return {
    title: pull.title,
    body: pull.body ?? "",
    headRef: pull.head.ref,
    sameRepository: pull.head.repo?.full_name === GITHUB_REPOSITORY,
    commits: commits.map(({ sha, commit }) => ({ sha, message: commit.message })),
  };
};

if (import.meta.main) {
  const problems = policyProblems(await fetchPullRequest());
  for (const problem of problems) console.log(`::error::${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log("The pull request follows the policy.");
}
