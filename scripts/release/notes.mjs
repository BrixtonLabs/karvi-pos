import { readFileSync, writeFileSync } from "node:fs";

import { extractChangelogSection } from "./lib.mjs";

const API = process.env.GITHUB_API_URL ?? "https://api.github.com";
const REPOSITORY = process.env.GITHUB_REPOSITORY;
const TOKEN = process.env.GITHUB_TOKEN;
const MAX_COMMITS = 250;

async function github(path, init = {}) {
  const response = await fetch(`${API}/repos/${REPOSITORY}${path}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${TOKEN}`,
      "x-github-api-version": "2022-11-28",
      ...(init.body ? { "content-type": "application/json" } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${init.method ?? "GET"} ${path} failed with ${response.status}: ${await response.text()}`);
  return response.json();
}

async function generatedNotes(tag, sha, previousTag) {
  const body = { tag_name: tag, target_commitish: sha };
  if (previousTag) body.previous_tag_name = previousTag;
  const result = await github("/releases/generate-notes", { method: "POST", body: JSON.stringify(body) });
  return result.body.trim();
}

async function commitsInRange(sha, previousTag) {
  if (previousTag) {
    const commits = [];
    for (let page = 1; commits.length < MAX_COMMITS; page += 1) {
      const result = await github(`/compare/${encodeURIComponent(previousTag)}...${sha}?per_page=100&page=${page}`);
      commits.push(...result.commits);
      if (result.commits.length < 100) break;
    }
    return commits.slice(0, MAX_COMMITS);
  }
  const commits = [];
  for (let page = 1; commits.length < MAX_COMMITS; page += 1) {
    const result = await github(`/commits?sha=${sha}&per_page=100&page=${page}`);
    commits.push(...result);
    if (result.length < 100) break;
  }
  return commits.slice(0, MAX_COMMITS);
}

function contributorsOf(commits) {
  const names = new Set();
  for (const commit of commits) {
    const login = commit.author?.login;
    if (login) {
      if (!login.endsWith("[bot]")) names.add(`@${login}`);
    } else if (commit.commit?.author?.name) {
      names.add(commit.commit.author.name);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

async function commitsWithoutPullRequest(commits) {
  const result = [];
  for (const commit of commits) {
    if ((commit.parents ?? []).length > 1) continue;
    const pulls = await github(`/commits/${commit.sha}/pulls`);
    if (pulls.length === 0) result.push(`- ${commit.commit.message.split("\n")[0]} (${commit.sha.slice(0, 7)})`);
  }
  return result;
}

async function main() {
  const [channel, output] = process.argv.slice(2);
  const tag = process.env.RELEASE_TAG;
  const sha = process.env.RELEASE_SHA;
  const previousTag = process.env.PREVIOUS_TAG || null;
  const version = process.env.RELEASE_VERSION;
  if (!REPOSITORY || !TOKEN || !tag || !sha || !output) {
    throw new Error("GITHUB_REPOSITORY, GITHUB_TOKEN, RELEASE_TAG, RELEASE_SHA and an output path are required.");
  }

  const parts = [];
  if (channel === "production") {
    const overview = extractChangelogSection(readFileSync("CHANGELOG.md", "utf8"), version);
    parts.push(`## Overview\n\n${overview}`);
  } else {
    parts.push(
      `> Pre-release of Karvi ${version} built from \`staging\`. It is for testing and is not a stable release.`,
    );
  }

  if (channel === "production" && !previousTag) {
    parts.push("## What's Changed\n\nThis is the first stable release of Karvi. The overview above lists everything it includes.");
  } else {
    parts.push(await generatedNotes(tag, sha, previousTag));
  }

  const commits = await commitsInRange(sha, previousTag);
  const direct = previousTag ? await commitsWithoutPullRequest(commits) : [];
  if (direct.length > 0) parts.push(`## Changes without a pull request\n\n${direct.join("\n")}`);

  const contributors = contributorsOf(commits);
  if (contributors.length > 0) parts.push(`## Contributors\n\n${contributors.map((name) => `- ${name}`).join("\n")}`);

  writeFileSync(output, `${parts.join("\n\n")}\n`);
  console.log(`Release notes written to ${output}.`);
}

main().catch((error) => {
  console.log(`::error::${String(error.message).split("\n")[0]}`);
  console.error(error);
  process.exit(1);
});
