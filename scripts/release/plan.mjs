import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

import { extractChangelogSection, pickPreviousTag, planRelease, ReleaseError } from "./lib.mjs";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function lines(output) {
  return output === "" ? [] : output.split("\n");
}

function readTags() {
  return lines(git("for-each-ref", "refs/tags/v*", "--format=%(refname:short) %(objectname) %(*objectname)")).map((line) => {
    const [name, object, peeled] = line.split(" ");
    return { name, sha: peeled || object };
  });
}

function setOutputs(values) {
  const text = Object.entries(values)
    .map(([key, value]) => `${key}=${value ?? ""}`)
    .join("\n");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${text}\n`);
  console.log(text);
}

function main() {
  const channel = process.argv[2];
  const packageVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
  const appVersion = JSON.parse(readFileSync("app.json", "utf8")).expo?.version;
  const headSha = git("rev-parse", "HEAD");
  const tags = readTags();
  const headTags = tags.filter((tag) => tag.sha === headSha).map((tag) => tag.name);
  const previousTag = pickPreviousTag(channel, lines(git("tag", "--merged", "HEAD", "--list", "v*")), headTags);

  let hasChanges = true;
  if (previousTag) {
    try {
      git("diff", "--quiet", previousTag, "HEAD");
      hasChanges = false;
    } catch {
      hasChanges = true;
    }
  }

  const changelog = readFileSync("CHANGELOG.md", "utf8");
  const plan = planRelease({
    channel,
    packageVersion,
    appVersion,
    tags,
    headSha,
    previousTag,
    hasChanges,
    changelogHasVersion: extractChangelogSection(changelog, packageVersion) !== null,
  });

  if (plan.release) {
    console.log(`::notice::${plan.reason} Releasing ${plan.tag} from ${headSha.slice(0, 7)}${previousTag ? ` (previous ${previousTag})` : ""}.`);
  } else {
    console.log(`::${plan.level}::${plan.reason}`);
  }

  setOutputs({
    release: String(plan.release),
    tag: plan.tag,
    version: packageVersion,
    previous_tag: plan.previousTag,
    existing_tag: String(Boolean(plan.existingTag)),
    sha: headSha,
  });
}

try {
  main();
} catch (error) {
  const message = error instanceof ReleaseError ? error.message : String(error?.stack ?? error);
  console.log(`::error::${message.split("\n")[0]}`);
  console.error(message);
  process.exit(1);
}
