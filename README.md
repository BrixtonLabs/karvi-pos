<div align="center">

<img src="assets/images/icons/icon.png" alt="Karvi app icon" width="120" height="120">

# Karvi

**Business, Simplified.**

A simple point of sale and business management app for small shops.

[![CI](https://github.com/BrixtonLabs/karvi-pos/actions/workflows/ci.yml/badge.svg)](https://github.com/BrixtonLabs/karvi-pos/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/platform-Android-3DDC84)
![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-000020)
![Offline first](https://img.shields.io/badge/offline-first-F97316)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache_2.0-blue)](LICENSE)

</div>

---

Karvi is an offline-first point of sale (POS) and business management app for small businesses. It helps shop owners set up their business, organise their products and, as development continues, record sales, track stock and manage customer credit, all from their phone.

It is designed for small shops such as grocery and general stores, pharmacies, clothing, electronics and hardware shops, cafes and salons, starting with businesses in Nepal (NPR is the default currency).

**Offline first.** Everything is stored in a SQLite database on the device. Karvi works without an internet connection, and your data stays on your phone.

**Status: early development.** Karvi has no releases yet and is not ready for day-to-day business use. Data formats may still change between versions, although every change ships with a migration that keeps existing data.

## Features

### Available

- **Onboarding**: choose a business type, enter business and owner details, and set preferences for tax, stock tracking and low stock alerts.
- **Business profile**: edit business details and the owner's personal information.
- **Categories**: ready-made categories for the chosen business type, plus custom categories with icons and colours. Archive and restore.
- **Units of measure**: fifteen built-in units, from pieces and dozens to kilograms, litres and cartons, plus custom units such as strips or bundles. Archive and restore.
- **Products**: add, edit, view, archive, restore and delete products, with cost and selling prices, SKU, barcode, category and unit. Search by name, SKU or barcode, and filter by status and category.
- **Stock quantities**: set an opening stock when adding a product and see the stock on hand on the product list and details, for businesses with stock tracking turned on.
- **Stock adjustments**: add or remove stock with a reason such as received, damaged, expired, lost or correction, and see the full history of changes on each product.
- **Low stock alerts**: set a low stock level per product, filter the product list to what is running low, see the count on Home and get a notification on your device when a product reaches its level.
- **Sales**: build a cart, set quantities and complete a sale. Give a discount on a product or on the whole sale, as an amount or a percentage. Tax is added at your business rate when tax is turned on. Record whether the customer paid by cash, eSewa, Khalti or bank transfer, and to which bank, or split the bill between them. Stock goes down automatically and recent sales show on the Sales tab and Home. Search the full sales history by sale number, product or date, share or download a sale's receipt as a PDF, and return some or all of its items with the refund and stock recorded.
- **Customers**: save customers with their name, phone number and an optional address and note. Search them by name or phone, link a sale to a customer from the cart, and see each customer's past sales and what they have spent. Archive customers you no longer sell to and restore them later.
- **Udharo (credit)**: sell fully or partly on credit to a customer, record their repayments in cash, by wallet or by bank, and see what each customer owes with their full history. The Customers tab shows the total to collect and who owes the most.
- **Expenses**: record rent, salaries, bills and other costs by category, with built-in and your own categories. See the total for today, the week, the month or the year and where the money went, and edit or delete expenses. Each expense comes out of the cash, wallet or bank balance it was paid from.
- **Themes**: Orange, Green or Blue, each in light or dark, or following the system.

### In Development

- Product photos (stored by the database; the photo picker is not built yet).
- **Cash and bank**: see how much was sold through cash, eSewa, Khalti and each bank. Add any number of banks from a list of Nepali banks, set opening balances, and adjust the balances with a note.
- Sales: printing receipts on a receipt printer is not built yet.
- Profit figures on Home: the layout exists, but it does not show real data yet.

### Planned

- Point of sale: printing on receipt printers.
- Suppliers and reports.
- Backup, accounts and cloud sync.

See the [roadmap](docs/ROADMAP.md) for details.

## Screenshots

There are no screenshots in the repository yet. They will be added as the main flows stabilise.

## Technology Stack

| Area | Technology |
| --- | --- |
| Framework | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19 with the React Compiler |
| Language | TypeScript |
| Navigation | Expo Router with typed routes |
| Database | SQLite via expo-sqlite |
| State | Zustand |
| Forms and validation | React Hook Form and Zod |
| UI | React Native Reanimated, React Native SVG, Lucide icons, Inter font |
| Testing | Jest with jest-expo, and Node's built-in SQLite for database tests |
| Tooling | pnpm, ESLint, GitHub Actions, EAS Build |

## Getting Started

### Prerequisites

- Node.js 26
- pnpm 12.18.0 (`npm install --global pnpm@12.18.0`)
- An Android emulator, an iOS simulator, or a phone with Expo Go or a development build

### Installation

```bash
git clone https://github.com/BrixtonLabs/karvi-pos.git
cd karvi-pos
pnpm install
```

No environment variables are needed for local development.

### Development

```bash
pnpm start      # start the Expo dev server
pnpm android    # open on Android
pnpm ios        # open on iOS
pnpm web        # open in a browser
```

### Testing and Checks

```bash
pnpm lint           # ESLint
pnpm typecheck      # TypeScript
pnpm test           # Jest tests
pnpm test:scripts   # release script tests
```

### Builds

Android builds run on [EAS Build](https://docs.expo.dev/build/introduction/) and need access to the Expo project:

```bash
pnpm build:staging  # internal APK with the staging profile
pnpm build:prod     # APK with the production profile
```

See the [development guide](docs/DEVELOPMENT.md) for more detail and troubleshooting.

## Architecture

Karvi runs entirely on the device, in layers that each call only the one below:

```
Routes (Expo Router) → Screens → Stores and hooks (Zustand) → Services (rules, Zod) → Repositories (SQL) → SQLite
```

- Every business-owned record has a `business_id`, and every query filters by it, so several businesses can share a device safely.
- Records use UUIDs generated on the device, ready for future sync.
- Schema changes are versioned migrations that preserve existing data.

Read more in [Architecture](docs/ARCHITECTURE.md) and [Database](docs/DATABASE.md).

## Roadmap

The [roadmap](docs/ROADMAP.md) shows what is complete, in progress and planned, from the foundation through POS, inventory, customers, reports and cloud sync.

## Contributing

Contributions are welcome, from bug reports and documentation fixes to new features. Start with the [contribution guidelines](.github/CONTRIBUTING.md), which cover setup, the branching model, commit conventions and how to write safe database migrations.

Pull requests go into `main`. Releases are automated: when maintainers promote `main` to `staging`, a pre-release is published, and when they promote `staging` to `prod`, a stable release is published. See [Releases](docs/RELEASES.md) and the [changelog](CHANGELOG.md).

## Community and Support

- [Code of Conduct](.github/CODE_OF_CONDUCT.md)
- [Security Policy](.github/SECURITY.md): report vulnerabilities privately, never in public issues
- [Support](.github/SUPPORT.md)
- [Issue tracker](https://github.com/BrixtonLabs/karvi-pos/issues)
- [Contribution guidelines](.github/CONTRIBUTING.md)

## License

Copyright 2026 Brixton Labs.

Karvi is open source under the [Apache License 2.0](LICENSE). You may use, modify and distribute it, including commercially, as long as you keep the license and copyright notices and state the changes you made.

The license does not grant rights to the Karvi name or logo. Forks must use their own name and branding.

By contributing, you agree that your contributions are licensed under the same license.
