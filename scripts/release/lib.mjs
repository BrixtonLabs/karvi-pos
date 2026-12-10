const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-rc\.([1-9]\d*))?$/;

export const CHANNELS = ["staging", "production"];

export const UNRELEASED_TEMPLATE = ["### Added", "", "### Changed", "", "### Fixed", "", "### Removed", "", "### Security"].join("\n");

export class ReleaseError extends Error {}

export function parseVersion(value) {
  const match = VERSION_PATTERN.exec(String(value).trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    rc: match[4] === undefined ? null : Number(match[4]),
  };
}

export function parseTag(tag) {
  return tag.startsWith("v") ? parseVersion(tag.slice(1)) : null;
}

export function formatVersion({ major, minor, patch, rc }) {
  const core = `${major}.${minor}.${patch}`;
  return rc === null ? core : `${core}-rc.${rc}`;
}

export function compareVersions(a, b) {
  for (const key of ["major", "minor", "patch"]) {
    if (a[key] !== b[key]) return a[key] - b[key];
  }
  if (a.rc === b.rc) return 0;
  if (a.rc === null) return 1;
  if (b.rc === null) return -1;
  return a.rc - b.rc;
}

export function sameCore(a, b) {
  return a.major === b.major && a.minor === b.minor && a.patch === b.patch;
}

function highest(tags) {
  let best = null;
  for (const tag of tags) {
    const version = parseTag(tag);
    if (!version) continue;
    if (!best || compareVersions(version, best.version) > 0) best = { tag, version };
  }
  return best?.tag ?? null;
}

export function pickPreviousTag(channel, mergedTags, headTags) {
  const candidates = mergedTags.filter((tag) => !headTags.includes(tag) && parseTag(tag));
  if (channel === "production") return highest(candidates.filter((tag) => parseTag(tag).rc === null));
  return highest(candidates);
}

export function planRelease({ channel, packageVersion, appVersion, tags, headSha, previousTag, hasChanges, changelogHasVersion }) {
  if (!CHANNELS.includes(channel)) throw new ReleaseError(`Unknown release channel "${channel}".`);

  const version = parseVersion(packageVersion);
  if (!version || version.rc !== null) {
    throw new ReleaseError(`package.json version "${packageVersion}" must be a stable MAJOR.MINOR.PATCH version.`);
  }
  if (appVersion !== packageVersion) {
    throw new ReleaseError(
      `app.json expo.version "${appVersion}" does not match package.json version "${packageVersion}". Run "pnpm release:version ${packageVersion}" and commit the result.`,
    );
  }

  const stableTag = `v${packageVersion}`;
  const parsedTags = tags.map((tag) => ({ ...tag, version: parseTag(tag.name) })).filter((tag) => tag.version);
  const stableTags = parsedTags.filter((tag) => tag.version.rc === null);
  const latestStable = highest(stableTags.map((tag) => tag.name));
  const existingStable = stableTags.find((tag) => tag.name === stableTag);

  const headTag = parsedTags.find(
    (tag) =>
      tag.sha === headSha &&
      sameCore(tag.version, version) &&
      (channel === "production" ? tag.version.rc === null : tag.version.rc !== null),
  );
  if (headTag) {
    return { release: true, existingTag: true, tag: headTag.name, previousTag, reason: `${headTag.name} already points at this commit.` };
  }

  if (latestStable && compareVersions(version, parseTag(latestStable)) < 0) {
    throw new ReleaseError(`package.json version ${packageVersion} is lower than the latest stable release ${latestStable}.`);
  }

  if (previousTag && !hasChanges) {
    return { release: false, level: "notice", reason: `No changes since ${previousTag}. Nothing to release.` };
  }

  if (channel === "staging") {
    if (existingStable) {
      return {
        release: false,
        level: "warning",
        reason: `${stableTag} is already released. Run "pnpm release:version <next>" in a pull request to start pre-releases for the next version.`,
      };
    }
    const rcNumbers = parsedTags.filter((tag) => sameCore(tag.version, version) && tag.version.rc !== null).map((tag) => tag.version.rc);
    const rc = rcNumbers.length === 0 ? 1 : Math.max(...rcNumbers) + 1;
    return { release: true, existingTag: false, tag: `v${formatVersion({ ...version, rc })}`, previousTag, reason: "New pre-release." };
  }

  if (existingStable) {
    throw new ReleaseError(
      `${stableTag} is already released at ${existingStable.sha.slice(0, 7)}, and prod has new changes. Bump the version with "pnpm release:version <next>" and prepare the changelog before promoting to prod.`,
    );
  }
  if (!changelogHasVersion) {
    throw new ReleaseError(`CHANGELOG.md has no "## [${packageVersion}]" section. Run "pnpm release:changelog" in the release pull request.`);
  }
  return { release: true, existingTag: false, tag: stableTag, previousTag, reason: "New stable release." };
}

function sections(text) {
  const lines = text.split(/\r?\n/);
  const result = [];
  let current = null;
  lines.forEach((line, index) => {
    const heading = /^## \[([^\]]+)\]/.exec(line);
    if (heading) {
      if (current) current.end = index;
      current = { name: heading[1], start: index, end: lines.length };
      result.push(current);
    } else if (/^\[[^\]]+\]:\s/.test(line) && current) {
      current.end = index;
      current = null;
    }
  });
  return { lines, sections: result };
}

function stripEmptyHeadings(body) {
  const blocks = body.split(/\n(?=### )/);
  return blocks
    .filter((block) => {
      if (!block.startsWith("### ")) return block.trim() !== "";
      return block.split("\n").slice(1).join("\n").trim() !== "";
    })
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractChangelogSection(text, version) {
  const { lines, sections: found } = sections(text);
  const section = found.find((entry) => entry.name === version);
  if (!section) return null;
  const body = stripEmptyHeadings(lines.slice(section.start + 1, section.end).join("\n"));
  return body === "" ? null : body;
}

export function prepareChangelog(text, { version, date, repositoryUrl }) {
  if (!parseVersion(version) || parseVersion(version).rc !== null) throw new ReleaseError(`"${version}" is not a stable version.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ReleaseError(`"${date}" is not a YYYY-MM-DD date.`);

  const { lines, sections: found } = sections(text);
  if (found.some((entry) => entry.name === version)) throw new ReleaseError(`CHANGELOG.md already has a section for ${version}.`);
  const unreleased = found.find((entry) => entry.name === "Unreleased");
  if (!unreleased) throw new ReleaseError('CHANGELOG.md has no "## [Unreleased]" section.');

  const entries = stripEmptyHeadings(lines.slice(unreleased.start + 1, unreleased.end).join("\n"));
  if (entries === "") throw new ReleaseError("The Unreleased section is empty. Add the changes for this release first.");

  const previous = found.find((entry) => entry !== unreleased && parseVersion(entry.name));
  const head = lines.slice(0, unreleased.start).join("\n").trimEnd();
  const rest = lines
    .slice(unreleased.end)
    .join("\n")
    .split("\n")
    .filter((line) => !/^\[(Unreleased|\d+\.\d+\.\d+)\]:\s/.test(line))
    .join("\n")
    .trim();

  const links = [`[Unreleased]: ${repositoryUrl}/compare/v${version}...HEAD`];
  links.push(
    previous
      ? `[${version}]: ${repositoryUrl}/compare/v${previous.name}...v${version}`
      : `[${version}]: ${repositoryUrl}/releases/tag/v${version}`,
  );
  const existingLinks = lines.filter((line) => /^\[\d+\.\d+\.\d+\]:\s/.test(line));

  return [
    head,
    "",
    "## [Unreleased]",
    "",
    UNRELEASED_TEMPLATE,
    "",
    `## [${version}] - ${date}`,
    "",
    entries,
    "",
    rest,
    "",
    ...links,
    ...existingLinks,
    "",
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

export function repositoryUrlFromRemote(remote) {
  const match = /github\.com[:/]([^/]+)\/(.+?)(?:\.git)?\/?$/.exec(remote.trim());
  if (!match) throw new ReleaseError(`Cannot derive a GitHub URL from remote "${remote}".`);
  return `https://github.com/${match[1]}/${match[2]}`;
}
