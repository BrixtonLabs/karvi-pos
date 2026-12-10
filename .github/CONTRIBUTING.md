# Contributing to Karvi

Thanks for your interest in Karvi. Karvi is an offline-first POS and business management app for small businesses, and contributions of every size are welcome: a typo fix, a bug report, a test or a whole feature.

We care most about three things:

- **Shop owners' data is safe.** Data lives on their device. A bug that loses or mixes up records is the worst kind of bug.
- **It works offline.** Every feature must work without a network connection.
- **It stays simple.** Small, focused changes are easier to review and safer to ship.

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to Contribute

- Report bugs and suggest features through [issues](https://github.com/BrixtonLabs/karvi-pos/issues).
- Improve the documentation.
- Add tests for existing behaviour.
- Fix bugs or build features from the [roadmap](../docs/ROADMAP.md). Issues labelled `good first issue` are a good place to start.

For anything larger than a small fix, open or comment on an issue first so the approach can be agreed before you write the code.

## Reporting Bugs

Use the [bug report form](https://github.com/BrixtonLabs/karvi-pos/issues/new?template=bug_report.yml). Include the steps to reproduce it, what you expected, what happened, your device and the app version. Remove any real business or customer data from screenshots.

Security problems must not be reported in public issues. See the [security policy](SECURITY.md).

## Suggesting Features

Check the [roadmap](../docs/ROADMAP.md) first, then use the [feature request form](https://github.com/BrixtonLabs/karvi-pos/issues/new?template=feature_request.yml). Describe the problem a business owner has, not only the solution you have in mind.

## Setting Up Your Environment

You need:

- Node.js 26, the version CI uses. The database tests need at least Node.js 22.5 for the built-in `node:sqlite` module.
- pnpm 12: `npm install --global pnpm@12.18.0`. Node.js 25 and newer no longer bundle Corepack.
- Git.
- An Android emulator, iOS simulator or a phone with Expo Go or a Karvi development build.

See the [development guide](../docs/DEVELOPMENT.md) for details and troubleshooting.

## Installing Dependencies

```bash
git clone https://github.com/BrixtonLabs/karvi-pos.git
cd karvi-pos
pnpm install
```

Add new packages with `npx expo install <package>` so you get versions that match the Expo SDK. Do not edit the `ios/` or `android/` folders; they are generated.

## Running the App

```bash
pnpm start      # start the Expo dev server
pnpm android    # start and open on Android
pnpm ios        # start and open on iOS
```

## Running Lint and Tests

Run these before opening a pull request. CI runs the same checks.

```bash
pnpm lint           # ESLint
pnpm typecheck      # TypeScript
pnpm test           # Jest unit and database tests
pnpm test:scripts   # tests for the release scripts
```

## Branching Strategy

```
prod
  └── staging
        └── main
              └── feature branches
```

| Branch | Purpose | Who merges into it |
| --- | --- | --- |
| `main` | Default branch. All finished work is collected here. | Maintainers, from contributor pull requests |
| `staging` | Testing. Every promotion from `main` becomes a pre-release. | Maintainers only |
| `prod` | Production. Every promotion from `staging` becomes a stable release. | Maintainers only |
| `feature/*`, `fix/*`, `docs/*` | Your work. | You |

The normal flow:

```
feature/my-feature ──PR──▶ main ──promotion PR──▶ staging ──release PR──▶ prod
                                                  (pre-release)        (stable release)
```

1. Create your branch from `main`: `git switch main && git pull && git switch -c feature/my-feature`.
2. Open a pull request into `main`. It is squash-merged once it passes the **Quality Gates** check and review.
3. When a set of changes is ready for testing, a maintainer promotes `main` to `staging`. That publishes a pre-release.
4. When a pre-release has been tested, a maintainer promotes `staging` to `prod`. That publishes a stable release.

Contributors only open pull requests into `main`. Promotions into `staging` and `prod` are done by maintainers and must pass the same Quality Gates check. See [Releases](../docs/RELEASES.md).

### Hotfixes

For an urgent fix to production:

1. A maintainer creates `hotfix/short-name` from `prod`.
2. The fix, a patch version bump (`pnpm release:version 0.2.1`) and its changelog entry (`pnpm release:changelog`) go in one pull request into `prod`. It must pass Quality Gates like any other pull request.
3. After it is released, the same branch is merged into `main` with a pull request (using a merge commit), so the fix is not lost in the next release. If `main` has already moved to a newer version, keep `main`'s version in `package.json` and `app.json` when resolving the merge, and keep both changelog sections.

## Commit Conventions

Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
type(scope): description
```

- **type**: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `ci` or `build`.
- **scope** (optional): the area changed, such as `products`, `categories`, `database` or `onboarding`.
- **description**: lowercase, imperative and short.

Examples:

```
feat(products): add product creation
fix(categories): prevent duplicate category names
docs(readme): update installation guide
test(products): add repository tests
refactor(database): improve migration handling
chore(deps): update expo dependencies
```

Prefer several small commits that each do one thing over one large commit. Mark breaking changes with `!` after the type, such as `feat(database)!: ...`, and explain them in the commit body.

## Pull Request Process

1. Keep the pull request focused on one change.
2. Fill in the [pull request template](PULL_REQUEST_TEMPLATE.md).
3. Add a label: `feature`, `bug`, `enhancement`, `refactor`, `documentation`, `performance` or `breaking-change`. Labels decide the section the change appears in in the release notes.
4. Write a clear title. It becomes the line in the release notes.
5. For user-facing changes, add a line under `## [Unreleased]` in [CHANGELOG.md](../CHANGELOG.md).
6. Make sure the **Quality Gates** check passes.
7. Resolve all review conversations.

## Code Review Expectations

- Reviews look at correctness, data safety, offline behaviour, readability and tests.
- Expect questions and suggestions. They are about the code, not about you.
- Reply to every comment, either with a change or an explanation.
- Maintainers aim to review promptly but cannot promise a response time.

## Code Conventions

- Routes live in `src/app/`. Everything else (components, hooks, services) lives outside it.
- Screens call stores or services, never SQL. Services hold business rules. Repositories hold SQL. See [Architecture](../docs/ARCHITECTURE.md).
- Shared app state uses Zustand stores in `src/stores/`. Forms use React Hook Form with Zod schemas.
- Every query on business-owned data filters by `business_id`.
- Money is stored as integer minor units. Use the helpers in `src/lib/money.ts`.
- The codebase does not use code comments. Prefer clear names and small functions.

## Documentation Expectations

- Update the README, the `docs/` folder or this guide when you change how something works.
- Update [docs/DATABASE.md](../docs/DATABASE.md) when you add a migration.
- Only document features that exist. Mark planned work as planned.

## Database Migration Safety

Shop owners keep their real records on their devices. A broken migration can destroy them, so migrations follow strict rules:

1. **Never edit a migration that has been merged.** Add a new one in `src/database/migrations/` with the next version number, and register it in `MIGRATIONS` in `index.ts`.
2. **Never drop data without moving it.** When a table changes shape, copy rows into the new table before dropping the old one, as `002_category_templates.ts` and `003_owners.ts` do.
3. **Keep migrations deterministic.** Do not depend on the current date, the network or app state outside the database.
4. **Each migration runs in a transaction**, so it either fully applies or not at all. Do not start your own transaction inside it.
5. **Add a test** in `src/database/__tests__/` that builds a database at the previous version, inserts realistic data, runs the migration and checks that the data survived.
6. Describe the migration in the pull request and in [docs/DATABASE.md](../docs/DATABASE.md).

## License

By contributing to Karvi, you agree that your contributions are licensed under the [Apache License 2.0](../LICENSE), the same license as the project.
