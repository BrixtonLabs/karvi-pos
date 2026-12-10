# Releases

This document explains how Karvi is versioned, how releases are created and what to do when something goes wrong.

## Versioning

Karvi follows [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.

| Change | Before 1.0 | From 1.0 |
| --- | --- | --- |
| Bug fixes only | PATCH, such as `0.2.0` → `0.2.1` | PATCH |
| New features or meaningful changes | MINOR, such as `0.2.1` → `0.3.0` | MINOR |
| Breaking changes, such as data that older versions cannot read | MINOR while below 1.0, and call it out | MAJOR |

`1.0.0` is reserved for the first stable production release. See the [roadmap](ROADMAP.md).

### Where the Version Lives

| Place | Example | Who changes it |
| --- | --- | --- |
| `package.json` `version` | `0.2.0` | Maintainers, with `pnpm release:version` |
| `app.json` `expo.version` | `0.2.0` | Same command, kept identical to `package.json` |
| Git tag | `v0.2.0-rc.3`, `v0.2.0` | The release workflows only |
| Android `versionCode`, iOS `buildNumber` | `14` | EAS, automatically (`appVersionSource: remote`, `autoIncrement`) |

The version in `package.json` is the **version being worked towards**. Staging publishes release candidates of it, and prod publishes it as stable. The release workflows fail if `app.json` and `package.json` disagree.

`app.json` uses `runtimeVersion.policy: appVersion`, so changing the version also changes which EAS Update builds can receive over-the-air updates. Bump it deliberately, not in every pull request.

## Release Channels

```
feature branches ──PR──▶ main ──promotion PR──▶ staging ──release PR──▶ prod
                                                   │                     │
                                         v0.2.0-rc.1, rc.2, …         v0.2.0
                                         GitHub pre-releases          GitHub stable release
```

- **`main`** collects finished work. Merging into `main` runs Quality Gates but publishes nothing.
- **`staging`** receives `main` when a maintainer decides it is ready for testing. Each promotion publishes a pre-release.
- **`prod`** receives `staging` once a pre-release has been tested. Each promotion publishes a stable release.

Promotion pull requests (`main` → `staging` and `staging` → `prod`) are always merged with **Create a merge commit**, never squash. Squashing would rewrite history so that the branches no longer share it, and later promotions would report false merge conflicts.

### Promoting `main` to `staging`

1. Open a pull request with base `staging` and compare `main`, titled for example `promote: main to staging`.
2. Wait for **Quality Gates** to pass, review the changes and merge with **Create a merge commit**.
3. The **Staging Pre-release** workflow publishes the next release candidate.

### Staging Pre-releases

`.github/workflows/staging-release.yml` runs on every push to `staging`:

1. **Quality Gates** runs on the pushed commit, using the same `ci.yml` as pull requests.
2. Only if it passes, **Publish pre-release** checks out that exact commit and plans the release (`scripts/release/plan.mjs`):
   - The version comes from `package.json`.
   - The next number is one higher than the highest existing `vX.Y.Z-rc.N` tag for that version.
   - If nothing changed since the previous release tag, nothing is published.
   - If `vX.Y.Z` is already a stable release, nothing is published and a warning asks for a version bump.
   - If the commit already has a release candidate tag (a re-run), that tag is reused.
3. Release notes are generated (see below) and a GitHub release is created, marked **pre-release** and never marked latest. The tag points at the tested commit.
4. If a new pre-release was published, **Build Android APK** starts an EAS build of that commit with the `staging` profile (internal distribution, `staging` update channel). The build message is the release candidate tag, so testers can find the APK for `v0.2.0-rc.3` on the EAS build page. The job only starts the build and does not wait for it. It needs an `EXPO_TOKEN` repository secret.

### Production Releases

`.github/workflows/production-release.yml` runs on every push to `prod`:

1. **Quality Gates** runs on the pushed commit.
2. Only if it passes, **Publish stable release** plans the release:
   - The tag is `v` plus the `package.json` version, such as `v0.2.0`.
   - It fails if that version is already released and prod has new changes. A version is never released twice or overwritten.
   - It fails if the version is lower than the latest stable release.
   - It fails if `CHANGELOG.md` has no section for the version.
   - If nothing changed since the previous stable release, nothing is published.
   - If the commit already has the tag (a re-run), that tag is reused.
3. A GitHub release is created, **not** marked pre-release, and marked as the latest release.
4. If a new stable release was published, **Build Android APK** starts an EAS build of that commit with the `production` profile (`production` update channel), with the release tag as the build message. Like the staging build, it does not wait for the build and needs the `EXPO_TOKEN` secret.

The **Karvi Android Build** workflow (`android-build.yml`) no longer runs on pushes. Use it from the Actions tab to start a build by hand, for example to rebuild a release whose EAS build failed.

Neither workflow pushes commits, so they never bypass branch protection, and the tagged commit is always the one that passed Quality Gates. They use only the built-in `GITHUB_TOKEN`, with `contents: write` limited to the release job.

## Release Notes

Release notes are built by `scripts/release/notes.mjs` from:

1. **Overview** (stable releases only): the version's section from `CHANGELOG.md`.
2. **What's Changed**: GitHub's [generated release notes](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes), listing merged pull requests since the previous release. Pull requests are grouped by label using `.github/release.yml`:

   | Label | Section |
   | --- | --- |
   | `breaking-change` | Breaking Changes |
   | `feature` | New Features |
   | `bug` | Bug Fixes |
   | `enhancement`, `refactor` | Improvements |
   | `performance` | Performance |
   | `documentation` | Documentation |
   | `dependencies` | Dependencies |
   | anything else | Other Changes |
   | `skip-changelog` | left out |

3. **Changes without a pull request**: commits pushed directly, listed by their first line, so nothing is silently missed.
4. **Contributors**: everyone with a commit in the range.

The previous release is the newest release tag on the branch's history: any tag for staging, and the newest stable tag for prod.

Good release notes start with good pull requests: a clear title, the right label and a description.

## Changelog

`CHANGELOG.md` uses the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format and is maintained with a **hybrid** approach:

| Step | Who | How |
| --- | --- | --- |
| Record a change | Contributor | Add a line under `## [Unreleased]` in the same pull request. |
| Generate detailed notes | GitHub | Release notes from pull request titles and labels. |
| Version the changelog | Maintainer | `pnpm release:changelog` in the release pull request moves `Unreleased` into `## [X.Y.Z] - YYYY-MM-DD` and updates the comparison links. |
| Check it | Workflow | The production release fails before tagging if the section is missing. |

Why the workflows do not edit `CHANGELOG.md` themselves: `main`, `staging` and `prod` only accept changes through pull requests that pass Quality Gates. A workflow pushing a commit would need to bypass that protection, and the released commit would no longer be the one that was tested. Keeping the change in the release pull request means the changelog is reviewed and tested like any other change.

Staging pre-releases do not change the changelog. Their contents are the `Unreleased` section at that commit plus their GitHub release notes. Released sections are never rewritten.

## Preparing a Production Release

1. Make sure everything for the release is on `main`.
2. Create a branch from `main`, such as `release/0.2.0`.
3. If `package.json` is not already at the target version, run `pnpm release:version 0.2.0`.
4. Run `pnpm release:changelog`. Review the new section: merge duplicate lines, make each line understandable to a shop owner, and add an `### Upgrade Notes` heading if users must do anything.
5. Open a pull request into `main`, label it `skip-changelog`, and merge it.
6. Promote `main` to `staging` as described above. This publishes the final release candidate. Test it on a device.
7. Open a pull request with base `prod` and compare `staging`, titled `release: v0.2.0`. Merge it with **Create a merge commit**.
8. Watch the **Production Release** workflow. When it finishes, check the release page.
9. Start the next cycle with a pull request into `main` that runs `pnpm release:version 0.3.0` (or `0.2.1` for a patch cycle). Until a new version is set, promotions to `staging` skip pre-releases with a warning, because the current version is already released.

Hotfixes follow [the hotfix process](../.github/CONTRIBUTING.md#hotfixes).

## Recovering From a Failed Release Workflow

Open the failed run in the **Actions** tab and read the error annotation at the top. Then:

| Failure | What to do |
| --- | --- |
| Quality Gates failed | No release was created. Fix the problem in a new pull request. The next push releases normally. |
| `app.json` and `package.json` versions differ | Run `pnpm release:version <version>` in a pull request. |
| `CHANGELOG.md` has no section | Run `pnpm release:changelog` in a pull request into `main`, then promote again. |
| Version already released | Bump the version and prepare the changelog in a pull request, then promote again. |
| Network or GitHub API error while publishing | Use **Re-run failed jobs**. The workflow detects the existing tag or release and does not create a second one. |

If a release must be created by hand, use the GitHub CLI from an up-to-date clone, pointing the tag at the exact commit that passed Quality Gates:

```bash
gh release create v0.2.0 --target <commit-sha> --title "Karvi v0.2.0" --notes-file notes.md --latest
gh release create v0.2.0-rc.4 --target <commit-sha> --title v0.2.0-rc.4 --notes-file notes.md --prerelease --latest=false
```

## Handling an Accidental Duplicate or Wrong Release

The workflows refuse to create a tag or release that already exists, so duplicates should not happen. If a wrong release is published anyway:

- **Wrong pre-release:** delete it and its tag. Nobody depends on release candidates.

  ```bash
  gh release delete v0.2.0-rc.4 --cleanup-tag --yes
  ```

- **Wrong stable release:** prefer publishing a new patch release that fixes it. Deleting or moving a stable tag breaks links and anyone who already downloaded it. If the release was published seconds ago by mistake and nobody can have used it, a maintainer may delete it with the same command.
- **Wrong release marked as latest:** edit the correct release and select **Set as the latest release**, or run `gh release edit vX.Y.Z --latest`.

Never re-point an existing tag to a different commit.

## GitHub Releases and EAS Builds Are Separate

| | GitHub Releases | EAS Builds |
| --- | --- | --- |
| What | Version history: tags, release notes, changelog, source snapshots | Android and iOS app binaries |
| Created by | `staging-release.yml` and `production-release.yml` | `android-build.yml` (on pushes to `staging` and `prod`) or `pnpm build:staging` / `pnpm build:prod` |
| Needs | `GITHUB_TOKEN` only | `EXPO_TOKEN` and an Expo account |
| Result | A page on GitHub | An APK or app bundle on EAS |

A GitHub production release is **not** an app store release. Nothing in the release workflows builds the app, uploads binaries or submits to a store. Store submission is a separate, manual step.

Note that `android-build.yml` runs independently of the release workflows and does not wait for Quality Gates.
