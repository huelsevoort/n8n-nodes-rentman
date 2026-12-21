// Creates the missing git tag and GitHub release for every version of the package on npm.
//
// A version gets a release only when it has neither a tag nor a release yet, has a CHANGELOG
// entry that is not withdrawn, and npm records the full commit it was published from (gitHead).
// The tag is created on exactly that commit, and the release text is the version's CHANGELOG
// entry. Run from a full clone (fetch-depth 0) with GH_TOKEN and GITHUB_REPOSITORY set;
// DRY_RUN=1 only prints what it would create.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const pkg = "n8n-nodes-rentman";
const repo = process.env.GITHUB_REPOSITORY;
const dryRun = process.env.DRY_RUN === "1";
if (!repo) throw new Error("GITHUB_REPOSITORY is not set");

const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8" }).trim();
const tryRun = (cmd, args) => {
  try {
    return run(cmd, args);
  } catch {
    return undefined;
  }
};

const versions = JSON.parse(run("npm", ["view", pkg, "versions", "--json"]));
const latest = run("npm", ["view", pkg, "dist-tags.latest"]);
const tags = new Set(run("git", ["tag", "--list"]).split("\n").filter(Boolean));
const releases = new Set();
for (let page = 1; ; page++) {
  const names = JSON.parse(
    run("gh", [
      "api",
      `repos/${repo}/releases?per_page=100&page=${page}`,
      "--jq",
      "[.[].tag_name]",
    ]),
  );
  names.forEach((n) => releases.add(n));
  if (names.length < 100) break;
}

const changelog = readFileSync("CHANGELOG.md", "utf8");
function changelogEntry(version) {
  const lines = changelog.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start === -1) return undefined;
  if (/withdrawn/i.test(lines[start])) return undefined;
  let end = lines.findIndex((l, i) => i > start && l.startsWith("## ["));
  if (end === -1) end = lines.length;
  return lines
    .slice(start + 1, end)
    .join("\n")
    .trim();
}

const dir = mkdtempSync(join(tmpdir(), "release-notes-"));
let failed = false;
for (const version of versions) {
  const tag = `v${version}`;
  if (tags.has(tag) || releases.has(tag)) continue;
  const entry = changelogEntry(version);
  if (!entry) {
    console.log(`${tag}: no CHANGELOG entry (or withdrawn), skipped`);
    continue;
  }
  const sha = tryRun("npm", ["view", `${pkg}@${version}`, "gitHead"]);
  if (
    !sha ||
    !/^[0-9a-f]{40}$/.test(sha) ||
    tryRun("git", ["cat-file", "-t", sha]) !== "commit"
  ) {
    console.log(
      `::warning::${tag}: npm has no commit of this repository for it (gitHead ${sha}), skipped`,
    );
    continue;
  }
  const pkgVersion = JSON.parse(
    run("git", ["show", `${sha}:package.json`]),
  ).version;
  if (pkgVersion !== version) {
    console.log(
      `::error::${tag}: package.json at ${sha} says ${pkgVersion}, skipped`,
    );
    failed = true;
    continue;
  }
  const api = version.split("-")[1];
  const title = `${tag} — Rentman API v${api}`;
  const notes = `${entry}\n\nnpm: https://www.npmjs.com/package/${pkg}/v/${version}\n`;
  const file = join(dir, `${version}.md`);
  writeFileSync(file, notes);
  console.log(
    `${tag}: release on ${sha}${version === latest ? " (latest)" : ""}`,
  );
  if (dryRun) continue;
  run("gh", [
    "release",
    "create",
    tag,
    "--repo",
    repo,
    "--target",
    sha,
    "--title",
    title,
    "--notes-file",
    file,
    `--latest=${version === latest}`,
  ]);
}
if (failed) process.exit(1);
