/**
 * Repository rules that a formatter, linter, or type checker can't express. Each checker is a
 * plain function with its own tests, so a checker that stops working fails too.
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import * as path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file: string): string => readFileSync(path.join(ROOT, file), "utf8");

/** Files Git tracks or would add, so a scratch file fails here before anyone commits it. */
const FILES = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split("\0")
  .filter((file) => file !== "")
  .filter((file) => lstatSync(path.join(ROOT, file), { throwIfNoEntry: false })?.isFile());

describe("scratch files", () => {
  const SCRATCH = [
    /(^|\/)(\.planning|\.?scratch)\//i,
    /(^|\/)docs\/(plans|research)\//i,
    /(^|\/)(PLAN|SCRATCH|NOTES|TODO|HANDOFF|PROGRESS)\.md$/i,
  ];
  const isScratch = (file: string) => SCRATCH.some((pattern) => pattern.test(file));

  it("are not in the repository", () => {
    expect(FILES.filter(isScratch)).toEqual([]);
  });

  it.each([".planning/a.md", "docs/plans/a.md", "PLAN.md", "app/SCRATCH.md", "scratch/a.ts"])(
    "include %s",
    (file) => {
      expect(isScratch(file)).toBe(true);
    },
  );

  it.each(["docs/ARCHITECTURE.md", "src/plan.ts", "docs/floor-plan.md"])(
    "do not include %s",
    (file) => {
      expect(isScratch(file)).toBe(false);
    },
  );
});

describe("client names and account IDs", () => {
  /**
   * Replace this placeholder with every client, organization, and internal project name that must
   * not appear in this repository. Case doesn't matter. In a public repository this list is public
   * too, so leave out a name that is itself a secret.
   */
  const FORBIDDEN_NAMES = ["example-client"];
  /** Obviously fake account IDs to use in docs and tests. */
  const PLACEHOLDER_ACCOUNT_IDS = ["000000000000", "111111111111", "222222222222"];

  const namesIn = (text: string) =>
    FORBIDDEN_NAMES.filter((name) => text.toLowerCase().includes(name.toLowerCase()));
  const accountIdsIn = (text: string) =>
    (text.match(/(?<![0-9a-z])\d{12}(?![0-9a-z])/gi) ?? []).filter(
      (id) => !PLACEHOLDER_ACCOUNT_IDS.includes(id),
    );

  const SELF = path.relative(ROOT, import.meta.filename);
  /** Text files, without the generated lockfile. */
  const SCANNED = FILES.filter((file) => file !== "pnpm-lock.yaml" && !read(file).includes("\0"));

  it("are scanned for in every part of the repository", () => {
    expect(SCANNED).toEqual(expect.arrayContaining(["AGENTS.md", "package.json", SELF]));
    for (const dir of [".github/", "docs/", "src/", "test/"])
      expect(
        SCANNED.some((file) => file.startsWith(dir)),
        dir,
      ).toBe(true);
  });

  it("are not in the repository", () => {
    const leaks = SCANNED.flatMap((file) => {
      const text = `${file}\n${read(file)}`;
      // This file has to spell out the names it looks for.
      return [...(file === SELF ? [] : namesIn(text)), ...accountIdsIn(text)].map(
        (leak) => `${file}: ${leak}`,
      );
    });
    expect(leaks).toEqual([]);
  });

  it("are found by the checkers", () => {
    const accountId = "1234".repeat(3);
    expect(FORBIDDEN_NAMES.flatMap((name) => namesIn(`for ${name.toUpperCase()}.`))).toEqual(
      FORBIDDEN_NAMES,
    );
    expect(accountIdsIn(`arn:aws:iam::${accountId}:role/ci`)).toEqual([accountId]);
    expect(accountIdsIn(`acct_${accountId}`)).toEqual([accountId]);
  });

  it("do not include placeholders, longer numbers, or hashes", () => {
    const digits = "1234".repeat(3);
    expect(accountIdsIn(PLACEHOLDER_ACCOUNT_IDS.join(" "))).toEqual([]);
    expect(accountIdsIn(`${digits}5 a${digits}f`)).toEqual([]);
  });
});

describe("src/domain import boundary", () => {
  const DOMAIN = path.join(ROOT, "src/domain");
  /** Packages that domain code may import. Add only packages that do no I/O. */
  const ALLOWED_PACKAGES: ReadonlyArray<RegExp> = [];

  /** Every module that `source` loads, in any import syntax. */
  const importsOf = (file: string, source: string): ReadonlyArray<string> => {
    const specifiers: Array<string> = [];
    const add = (node: ts.Node | undefined) =>
      specifiers.push(node && ts.isStringLiteralLike(node) ? node.text : "<computed specifier>");
    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node)) add(node.moduleSpecifier);
      else if (ts.isExportDeclaration(node) && node.moduleSpecifier) add(node.moduleSpecifier);
      else if (ts.isExternalModuleReference(node)) add(node.expression);
      else if (ts.isImportTypeNode(node))
        add(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined);
      else if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === "require"))
      )
        add(node.arguments[0]);
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest));
    return specifiers;
  };

  const violations = (file: string, source: string): ReadonlyArray<string> =>
    importsOf(file, source).filter((specifier) => {
      if (ALLOWED_PACKAGES.some((allowed) => allowed.test(specifier))) return false;
      if (!/^\.\.?(\/|$)/.test(specifier)) return true;
      const target = path.resolve(path.dirname(file), specifier);
      return target !== DOMAIN && !target.startsWith(DOMAIN + path.sep);
    });

  const domainFiles = FILES.filter((file) => /^src\/domain\/.*\.[cm]?[jt]sx?$/.test(file));

  it("has files to check", () => {
    expect(domainFiles).not.toEqual([]);
  });

  it.each(domainFiles)("holds in %s", (file) => {
    expect(violations(path.join(ROOT, file), read(file))).toEqual([]);
  });

  const nested = path.join(DOMAIN, "orders/total.ts");

  it.each([
    `import { round } from "./round.ts";`,
    `import type { Money } from "../money.ts";`,
    `export * from "../index.ts";`,
    `const tax = await import("./tax.ts");`,
    `const text = 'import fs from "node:fs"'; // import "../../server.ts"`,
  ])("accepts %s", (source) => {
    expect(violations(nested, source)).toEqual([]);
  });

  it.each([
    `import { readFile } from "node:fs/promises";`,
    `import { join } from "path";`,
    `import express from "express";`,
    `import { main } from "../../index.ts";`,
    `import type { Server } from "../../server/app.ts";`,
    `import "../../domain-events/register.ts";`,
    `export { main } from "../../index.ts";`,
    `import fs = require("node:fs");`,
    `const fs = require("node:fs");`,
    `const fs = await import("node:fs");`,
    `const module = await import(name);`,
    `type Stats = import("node:fs").Stats;`,
  ])("rejects %s", (source) => {
    expect(violations(nested, source)).toHaveLength(1);
  });
});

describe("pull request template", () => {
  it("has the four fixed headings, in order", () => {
    const headings = read(".github/pull_request_template.md").match(/^#+ .*$/gm);
    expect(headings).toEqual(["## Problem", "## Change", "## Result", "## Verification"]);
  });
});

describe("workflows", () => {
  interface Workflow {
    readonly on?: string | ReadonlyArray<string> | Readonly<Record<string, unknown>>;
    readonly permissions?: unknown;
    readonly jobs?: Readonly<Record<string, Job>>;
  }
  interface Job {
    readonly uses?: string;
    readonly "timeout-minutes"?: unknown;
    readonly steps?: ReadonlyArray<{ readonly uses?: string }>;
  }

  const isPinned = (uses: string) =>
    uses.startsWith("./") || /^docker:\/\/.+@sha256:[0-9a-f]{64}$|@[0-9a-f]{40}$/.test(uses);

  const problems = (source: string): ReadonlyArray<string> => {
    const { on = [], permissions, jobs = {} } = parse(source) as Workflow;
    const triggers = typeof on === "string" ? [on] : Array.isArray(on) ? on : Object.keys(on);
    const uses = Object.values(jobs)
      .flatMap((job) => [job.uses, ...(job.steps ?? []).map((step) => step.uses)])
      .filter((value) => value !== undefined);
    return [
      ...(triggers.includes("pull_request_target") ? ["runs on pull_request_target"] : []),
      // A map, because `write-all` is also a valid value.
      ...(typeof permissions === "object" && permissions !== null
        ? []
        : ["has no top-level permissions map"]),
      ...(Object.keys(jobs).length === 0 ? ["has no jobs"] : []),
      // GitHub doesn't allow a timeout on a job that calls a reusable workflow.
      ...Object.entries(jobs)
        .filter(([, job]) => job.uses === undefined && job["timeout-minutes"] === undefined)
        .map(([id]) => `job ${id} has no timeout-minutes`),
      ...uses.filter((value) => !isPinned(value)).map((value) => `${value} is not pinned to a SHA`),
      ...(source.match(/@[0-9a-f]{40}["']?[ \t]*$/gm) ?? []).map(
        (pin) => `${pin} has no version comment`,
      ),
    ];
  };

  const workflows = FILES.filter((file) =>
    /^(\.github\/workflows|packs\/[^/]+)\/[^/]+\.ya?ml$/.test(file),
  );

  it("include the CI and PR policy workflows", () => {
    expect(workflows).toEqual(
      expect.arrayContaining([".github/workflows/ci.yml", ".github/workflows/pr-policy.yml"]),
    );
  });

  it.each(workflows)("%s is hardened", (file) => {
    expect(problems(read(file))).toEqual([]);
  });

  const SHA = "0123456789abcdef0123456789abcdef01234567";
  const workflow = (uses: string) => `
on: pull_request
permissions: {}
jobs:
  check:
    timeout-minutes: 5
    steps:
      - uses: ${uses}
`;
  const valid = workflow(`actions/checkout@${SHA} # v1.2.3`);

  it("accept pinned and local actions, and reusable workflows without a timeout", () => {
    expect(problems(valid)).toEqual([]);
    expect(problems(workflow("./.github/actions/setup"))).toEqual([]);
    expect(
      problems(`${valid}  shared:\n    uses: org/repo/.github/workflows/a.yml@${SHA} # v1.0.0\n`),
    ).toEqual([]);
  });

  it.each([
    ["a tag", workflow("actions/checkout@v7")],
    ["a short SHA", workflow("actions/checkout@0123456")],
    ["a Docker tag", workflow("docker://alpine:3")],
    ["a pin without a version", workflow(`actions/checkout@${SHA}`)],
    ["no permissions", valid.replace("permissions: {}\n", "")],
    ["all permissions", valid.replace("permissions: {}", "permissions: write-all")],
    ["no timeout", valid.replace("    timeout-minutes: 5\n", "")],
    ["pull_request_target", valid.replace("on: pull_request", "on: [pull_request_target]")],
  ])("reject %s", (_, source) => {
    expect(problems(source)).toHaveLength(1);
  });
});

describe("agent context", () => {
  const agents = read("AGENTS.md");

  it("stays short, because agents load all of AGENTS.md in every session", () => {
    expect(agents.trimEnd().split("\n").length).toBeLessThanOrEqual(160);
  });

  it.each([
    [".nvmrc", "package.json is the one file that sets the Node.js version"],
    ["CLAUDE.md", "Claude Code reads AGENTS.md only when there is no CLAUDE.md"],
  ])("has no %s", (file, reason) => {
    expect(existsSync(path.join(ROOT, file)), reason).toBe(false);
  });

  // `packs/` exists only in the template. A repository copies the packs it needs, then deletes it.
  const hasPacks = existsSync(path.join(ROOT, "packs"));

  it("points to exactly the packs that exist", () => {
    const packs = hasPacks
      ? readdirSync(path.join(ROOT, "packs"), { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
      : [];
    const pointers = [...agents.matchAll(/\(packs\/([^/)]+)\/README\.md\)/g)].map(
      ([, name]) => name,
    );
    expect(pointers.toSorted()).toEqual(packs.toSorted());
  });

  it.runIf(hasPacks)("has no pack dependency in the root package.json", () => {
    const manifest = JSON.parse(read("package.json")) as Record<string, object>;
    const dependencies = Object.entries(manifest)
      .filter(([field]) => /dependencies$/i.test(field))
      .flatMap(([, packages]) => Object.keys(packages));
    expect(dependencies).toContain("vitest");
    expect(dependencies.filter((name) => /^(effect$|@effect\/)/.test(name))).toEqual([]);
  });
});
