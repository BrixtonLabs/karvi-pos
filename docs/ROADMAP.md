# Roadmap

This roadmap shows what exists in Karvi today and what is planned. It has no delivery dates; priorities can change as the project learns from the people using it.

**Status key:** ✅ Completed · 🚧 In progress · 📋 Planned

## 1. Foundation ✅

- ✅ Local SQLite database with versioned migrations and seeds.
- ✅ First-launch onboarding: business type, business details, owner and preferences.
- ✅ Owners linked to businesses, ready for one owner with several businesses.
- ✅ Business profile and personal info editing.
- ✅ Categories from templates per business type, plus custom categories with archive and restore.
- ✅ Fifteen default units of measure, plus custom units with archive and restore.
- ✅ Orange, Green and Blue color themes, each with light, dark and system appearance.
- ✅ Automated quality gates on pull requests.
- 📋 Switching between several businesses in the app. The data layer supports it; there is no screen yet.

## 2. Product Management 🚧

- ✅ Product list with search by name, SKU or barcode and filters for status and category.
- ✅ Add, edit, view, archive, restore and delete products.
- ✅ Unique SKU and barcode per business.
- ✅ Prices stored in minor units.
- 🚧 Product photos. The database stores a photo URI, but picking a photo is not built yet, so the field is hidden.
- 📋 Barcode scanning with the camera.

## 3. Inventory Management ✅

- ✅ Stock quantities per product, with an opening stock when adding a product.
- ✅ Stock adjustments with a reason and history.
- ✅ Low stock alerts per product, with a list filter, a Home dashboard count and device notifications, using the existing business preference.

## 4. POS and Sales 🚧

- ✅ Create a sale with a cart and quantities. Stock is reduced and recorded in the stock history.
- ✅ Discounts on a line or the whole sale, as an amount or a percentage.
- ✅ Tax using the business's default tax rate, added on top of the amount after discounts.
- ✅ Record how each sale was paid: cash, eSewa, Khalti or bank transfer to one of the business's banks, or split between them, with opening balances and balances that can be adjusted.
- ✅ Receipts as PDFs, shared or downloaded from a sale's details.
- 📋 Printing on receipt printers.
- ✅ Sales history with search and date filters, sharing a sale's receipt again, and returns that refund the customer and put stock back.

## 5. Customers and Credit ✅

- ✅ Customer records: add, edit, archive and restore customers, search them by name or phone, link sales to them and see their sales history.
- ✅ Credit (Udharo): sell fully or partly on credit, record repayments, see each customer's balance and history and the total owed.
- 📋 Payment reminders by SMS or WhatsApp.

## 6. Expenses, Suppliers and Reports 🚧

- ✅ Expenses such as rent, salaries and bills, with built-in and custom categories, period and category filters and totals.
- 📋 Suppliers, purchases and payables.
- 📋 Sales, profit and stock reports. Home shows today's sales; the profit figures are still placeholders.

## 7. Backup, Backend and Cloud Sync 📋

- 📋 Local backup and restore.
- 📋 Accounts and authentication.
- 📋 Cloud sync across devices, built on the existing UUIDs and timestamps.

## 8. Stable 1.0 Release 📋

- 📋 Core flows (products, inventory and sales) complete and tested on real devices.
- 📋 A documented upgrade path for every database migration.
- 📋 First stable release published from `prod`.

## Tracking Work

Roadmap items are tracked as GitHub issues. Maintainers can group them in a [GitHub Project](https://docs.github.com/en/issues/planning-and-tracking-with-projects) board. To suggest a change to the roadmap, open a [feature request](https://github.com/BrixtonLabs/karvi-pos/issues/new?template=feature_request.yml).
