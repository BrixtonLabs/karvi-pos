import { readFileSync, writeFileSync } from "node:fs";

import { parseVersion } from "./lib.mjs";

function replaceVersion(file, pattern, next) {
  const text = readFileSync(file, "utf8");
  const match = pattern.exec(text);
  if (!match) throw new Error(`No version field found in ${file}.`);
  writeFileSync(file, text.replace(pattern, `${match[1]}${next}${match[3]}`));
  return match[2];
}

const next = process.argv[2];
const parsed = next ? parseVersion(next) : null;
if (!parsed || parsed.rc !== null) {
  console.error('Usage: pnpm release:version <MAJOR.MINOR.PATCH>, for example "pnpm release:version 0.2.0".');
  process.exit(1);
}

const previousPackage = replaceVersion("package.json", /^(  "version": ")([^"]+)(",?)(?=\r?$)/m, next);
const previousApp = replaceVersion("app.json", /^(    "version": ")([^"]+)(",?)(?=\r?$)/m, next);

console.log(`package.json: ${previousPackage} -> ${next}`);
console.log(`app.json expo.version: ${previousApp} -> ${next}`);
console.log("Android versionCode and iOS buildNumber are managed by EAS (appVersionSource: remote) and were not changed.");
