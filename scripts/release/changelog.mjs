import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

import { prepareChangelog, ReleaseError, repositoryUrlFromRemote } from "./lib.mjs";

try {
  const dateFlag = process.argv.indexOf("--date");
  const date = dateFlag === -1 ? new Date().toISOString().slice(0, 10) : process.argv[dateFlag + 1];
  const version = JSON.parse(readFileSync("package.json", "utf8")).version;
  const remote = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" });

  const text = readFileSync("CHANGELOG.md", "utf8");
  writeFileSync("CHANGELOG.md", prepareChangelog(text, { version, date, repositoryUrl: repositoryUrlFromRemote(remote) }));
  console.log(`CHANGELOG.md: moved Unreleased entries into [${version}] - ${date}.`);
} catch (error) {
  console.error(error instanceof ReleaseError ? error.message : error);
  process.exit(1);
}
