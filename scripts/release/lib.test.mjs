import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  compareVersions,
  extractChangelogSection,
  parseTag,
  parseVersion,
  pickPreviousTag,
  planRelease,
  prepareChangelog,
  ReleaseError,
  repositoryUrlFromRemote,
} from "./lib.mjs";

const HEAD = "a".repeat(40);
const OLD = "b".repeat(40);

function plan(overrides) {
  return planRelease({
    channel: "staging",
    packageVersion: "0.2.0",
    appVersion: "0.2.0",
    tags: [],
    headSha: HEAD,
    previousTag: null,
    hasChanges: true,
    changelogHasVersion: false,
    ...overrides,
  });
}

describe("versions", () => {
  it("parses stable and release candidate versions", () => {
    assert.deepEqual(parseVersion("0.2.0"), { major: 0, minor: 2, patch: 0, rc: null });
    assert.deepEqual(parseTag("v0.2.0-rc.3"), { major: 0, minor: 2, patch: 0, rc: 3 });
    assert.equal(parseVersion("1.0"), null);
    assert.equal(parseVersion("01.0.0"), null);
    assert.equal(parseVersion("1.0.0-beta.1"), null);
    assert.equal(parseTag("0.2.0"), null);
  });

  it("orders release candidates before the stable version", () => {
    const sorted = ["v0.2.0", "v0.2.0-rc.10", "v0.1.1", "v0.2.0-rc.2"].sort((a, b) => compareVersions(parseTag(a), parseTag(b)));
    assert.deepEqual(sorted, ["v0.1.1", "v0.2.0-rc.2", "v0.2.0-rc.10", "v0.2.0"]);
  });
});

describe("pickPreviousTag", () => {
  const merged = ["v0.1.0", "v0.2.0-rc.1", "v0.2.0-rc.2", "notes"];

  it("uses the newest tag of any kind for staging", () => {
    assert.equal(pickPreviousTag("staging", merged, []), "v0.2.0-rc.2");
  });

  it("uses the newest stable tag for production", () => {
    assert.equal(pickPreviousTag("production", merged, []), "v0.1.0");
  });

  it("ignores tags on the commit being released", () => {
    assert.equal(pickPreviousTag("staging", merged, ["v0.2.0-rc.2"]), "v0.2.0-rc.1");
    assert.equal(pickPreviousTag("production", ["v0.1.0"], ["v0.1.0"]), null);
  });
});

describe("planRelease for staging", () => {
  it("starts at rc.1", () => {
    assert.equal(plan({}).tag, "v0.2.0-rc.1");
  });

  it("increments the highest existing release candidate", () => {
    const tags = [
      { name: "v0.2.0-rc.1", sha: OLD },
      { name: "v0.2.0-rc.4", sha: OLD },
      { name: "v0.1.0-rc.9", sha: OLD },
    ];
    assert.equal(plan({ tags, previousTag: "v0.2.0-rc.4" }).tag, "v0.2.0-rc.5");
  });

  it("reuses the tag already on this commit when a run is repeated", () => {
    const result = plan({ tags: [{ name: "v0.2.0-rc.2", sha: HEAD }], previousTag: "v0.2.0-rc.1" });
    assert.equal(result.release, true);
    assert.equal(result.existingTag, true);
    assert.equal(result.tag, "v0.2.0-rc.2");
  });

  it("skips when nothing changed since the previous release", () => {
    const result = plan({ tags: [{ name: "v0.2.0-rc.1", sha: OLD }], previousTag: "v0.2.0-rc.1", hasChanges: false });
    assert.equal(result.release, false);
  });

  it("skips with a warning once the version is already released", () => {
    const result = plan({ tags: [{ name: "v0.2.0", sha: OLD }], previousTag: "v0.2.0" });
    assert.equal(result.release, false);
    assert.equal(result.level, "warning");
  });

  it("never treats a stable tag on this commit as a pre-release", () => {
    const result = plan({ tags: [{ name: "v0.2.0", sha: HEAD }] });
    assert.equal(result.release, false);
  });
});

describe("planRelease for production", () => {
  const production = (overrides) => plan({ channel: "production", changelogHasVersion: true, ...overrides });

  it("releases the package version", () => {
    const result = production({ tags: [{ name: "v0.1.0", sha: OLD }, { name: "v0.2.0-rc.3", sha: OLD }], previousTag: "v0.1.0" });
    assert.equal(result.release, true);
    assert.equal(result.tag, "v0.2.0");
    assert.equal(result.previousTag, "v0.1.0");
  });

  it("requires a changelog section", () => {
    assert.throws(() => production({ changelogHasVersion: false }), ReleaseError);
  });

  it("refuses to release a version twice", () => {
    assert.throws(() => production({ tags: [{ name: "v0.2.0", sha: OLD }], previousTag: "v0.2.0" }), /already released/);
  });

  it("skips when prod has no changes since the last stable release", () => {
    assert.equal(production({ tags: [{ name: "v0.2.0", sha: OLD }], previousTag: "v0.2.0", hasChanges: false }).release, false);
  });

  it("refuses a version lower than the latest stable release", () => {
    assert.throws(() => production({ tags: [{ name: "v0.3.0", sha: OLD }] }), /lower than/);
  });

  it("reuses the stable tag on this commit when a run is repeated", () => {
    const result = production({ tags: [{ name: "v0.2.0", sha: HEAD }] });
    assert.equal(result.existingTag, true);
    assert.equal(result.tag, "v0.2.0");
  });

  it("ignores release candidate tags on this commit", () => {
    assert.equal(production({ tags: [{ name: "v0.2.0-rc.2", sha: HEAD }] }).tag, "v0.2.0");
  });
});

describe("planRelease validation", () => {
  it("rejects pre-release package versions", () => {
    assert.throws(() => plan({ packageVersion: "0.2.0-rc.1", appVersion: "0.2.0-rc.1" }), /stable/);
  });

  it("rejects mismatched app and package versions", () => {
    assert.throws(() => plan({ appVersion: "0.1.0" }), /does not match/);
  });
});

const CHANGELOG = `# Changelog

All notable changes to Karvi are documented here.

## [Unreleased]

### Added

- Product management.

### Changed

### Fixed

- Product card layout.

### Removed

### Security

## [0.1.0] - 2026-01-05

### Added

- Onboarding.

[Unreleased]: https://github.com/BrixtonLabs/karvi-pos/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/BrixtonLabs/karvi-pos/releases/tag/v0.1.0
`;

describe("changelog", () => {
  const repositoryUrl = "https://github.com/BrixtonLabs/karvi-pos";

  it("moves unreleased entries into a dated version section", () => {
    const result = prepareChangelog(CHANGELOG, { version: "0.2.0", date: "2026-02-01", repositoryUrl });
    assert.match(result, /## \[Unreleased\]\n\n### Added\n\n### Changed\n\n### Fixed\n\n### Removed\n\n### Security\n\n## \[0\.2\.0\] - 2026-02-01/);
    assert.equal(extractChangelogSection(result, "0.2.0"), "### Added\n\n- Product management.\n\n### Fixed\n\n- Product card layout.");
    assert.equal(extractChangelogSection(result, "0.1.0"), "### Added\n\n- Onboarding.");
    assert.equal(extractChangelogSection(result, "Unreleased"), null);
    assert.match(result, /\[Unreleased\]: https:\/\/github\.com\/BrixtonLabs\/karvi-pos\/compare\/v0\.2\.0\.\.\.HEAD\n\[0\.2\.0\]: .*compare\/v0\.1\.0\.\.\.v0\.2\.0\n\[0\.1\.0\]: .*releases\/tag\/v0\.1\.0\n$/);
  });

  it("links the first release to its tag", () => {
    const first = CHANGELOG.replace(/## \[0\.1\.0\][\s\S]*$/, "");
    const result = prepareChangelog(first, { version: "0.1.0", date: "2026-02-01", repositoryUrl });
    assert.match(result, /\[0\.1\.0\]: https:\/\/github\.com\/BrixtonLabs\/karvi-pos\/releases\/tag\/v0\.1\.0\n$/);
  });

  it("refuses to prepare an empty or duplicate release", () => {
    const empty = CHANGELOG.replace("- Product management.", "").replace("- Product card layout.", "");
    assert.throws(() => prepareChangelog(empty, { version: "0.2.0", date: "2026-02-01", repositoryUrl }), /empty/);
    assert.throws(() => prepareChangelog(CHANGELOG, { version: "0.1.0", date: "2026-02-01", repositoryUrl }), /already has/);
  });

  it("reads changelogs with Windows line endings", () => {
    assert.equal(extractChangelogSection(CHANGELOG.replace(/\n/g, "\r\n"), "0.1.0"), "### Added\n\n- Onboarding.");
  });

  it("derives the repository URL from ssh and https remotes", () => {
    assert.equal(repositoryUrlFromRemote("git@github.com:BrixtonLabs/karvi-pos.git\n"), repositoryUrl);
    assert.equal(repositoryUrlFromRemote("https://github.com/BrixtonLabs/karvi-pos"), repositoryUrl);
  });
});
