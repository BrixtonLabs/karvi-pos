# Changelog

All notable changes to Karvi are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html). See [docs/RELEASES.md](docs/RELEASES.md) for how this file is maintained.

## [Unreleased]

### Added

- Offline-first local storage in SQLite with versioned migrations and seed data.
- First-launch onboarding: business type, business details, owner details and preferences (tax, stock tracking, low stock alerts).
- Default categories created from templates for the selected business type.
- Category management: create, edit, archive and restore categories with an icon and colour.
- Fifteen default units of measure, such as piece, kilogram, litre and box.
- Custom units of measure: a Units screen under the More tab lists built-in and custom units. Add, edit, archive, restore and delete your own units with a name, symbol and unit type. Built-in units are read-only, and a unit that products use cannot be deleted.
- Owner records linked to businesses, prepared for one owner with several businesses.
- Business profile and personal info editing from the More tab.
- Product management: list, search by name, SKU or barcode, filter by status and category, add, edit, view details, archive, restore and delete archived products.
- Stock quantities per product: set an opening stock when adding a product, and see the stock on hand on the product list and the product details screen. Stock only shows when stock tracking is on for the business and the product. Existing products start at zero.
- Stock adjustments: add or remove stock for a product with a reason (received, damaged, expired, lost or correction) and an optional note, from the product details screen or the product options sheet. Stock cannot go below zero.
- Stock history on the product details screen, showing every change with its date, quantity, reason and the stock afterwards. Opening stock is recorded as the first entry. Products with stock history can be archived but not deleted.
- Low stock alerts: set a low stock level per product. Products at or below it are marked on the product list, which has a new Low stock filter, and the Home dashboard shows the low stock count and the products running low. Shown only when stock tracking and low stock alerts are on for the business.
- Low stock notifications: the device shows a notification whenever removing stock leaves a product at or below its low stock level, saying how much is left, or that it has run out. Tapping it opens the product. Settings has a new Notifications section to allow them.
- Sales: start a new sale from the Sales tab or Home, add products to a cart by searching by name, SKU or barcode, and change quantities, including decimals for products sold by weight or volume. The total updates as the cart changes. Completing the sale saves it with a sale number and the price of each product at that moment.
- Selling a product that tracks stock reduces its stock and shows as a "Sale" entry in its stock history. Only products in stock are offered for sale, quantities cannot go above the stock on hand, and a sale never takes stock below zero. A sale that leaves a product at or below its low stock level triggers the low stock notification.
- Discounts: in the cart, give a discount on a single product or on the whole sale, as an amount or a percentage. The cart shows the amount taken off and the new total, and the discount is saved with the sale and shown on its details. A discount cannot be larger than the line or the sale it applies to.
- Tax on sales: when tax is turned on for the business, each sale adds tax at the business's default rate, on top of the amount left after discounts. The cart and the sale details show the subtotal, tax and total separately. The rate is saved with each sale, so changing it later does not change old sales. Nothing changes for businesses with tax turned off.
- Payment methods: completing a sale records how the customer paid: cash, a wallet (eSewa or Khalti) or bank transfer. For a bank transfer, choose the bank it was paid into. A bill can be split between up to four payments, for example 3,000 by eSewa and 2,000 in cash; the sheet shows what is left to pay, and the sale can only be completed when the payments add up to the total. The app only records the payment; it does not take it. The sales list and sale details show how each sale was paid. Existing sales are recorded as cash.
- Banks: add as many bank accounts as you need from the More tab. Pick the bank from a searchable list of Nepal's commercial and development banks, or choose "Other bank" and type its name. Add an optional account number, needed for two accounts at the same bank, and an optional opening balance. Edit them, or archive ones you no longer use so they are not offered for new sales.
- Sales history: "See all" on the Sales tab opens every past sale, newest first, with its date, total and how it was paid. Search by sale number or product name, and filter by today, yesterday, the last 7 days or this month. A sale's receipt can be shared again as a PDF, or downloaded: on Android Karvi first asks you to allow a folder, such as Downloads, and saves receipts there from then on. If you close the folder picker, or access to the folder is later removed, it explains why and asks again; the confirmation after saving lets you change the folder, and on iOS the share sheet offers Save to Files. The receipt carries the Karvi logo and the business name, address, phone and email. It lists each item with quantity, rate and amount, and, only when the sale has them, item and sale discounts, the taxable amount and tax (it is titled Tax invoice when tax was charged), how much the customer saved, each payment of a split bill, and every return with its refund, reason and the net paid.
- Returns: return some or all items of a sale from its details. The refund is worked out from what the customer actually paid, including the sale discount and tax, and recorded as given back in cash, by eSewa or Khalti, or from a bank, which takes it out of that balance. Stock goes back with a `Return` entry in the stock history for products whose stock was taken out. The sale itself is never changed: its details list each return, the amount refunded and the net after returns, and the sales list marks returned sales. The Sales tab shows the amount refunded today.
- Cash and bank: a new screen under the More tab shows the cash, eSewa, Khalti and bank balances, today's sales by payment method and recent adjustments. Tap a balance to set its opening balance, or to add or take out money with a note, for example cash moved to the bank. The Sales tab shows today's sales by payment method.
- The Sales tab and Home now show today's sales total, the number of sales today and the most recent sales. Tap a sale to see its items.
- Prices stored as whole minor units (for example paisa) to avoid rounding errors.
- Product options in a bottom sheet.
- Light, dark and system themes, remembered between launches.
- Color themes: choose Orange, Green or Blue in Settings. The color applies across the app straight away, works with Light, Dark and System, and is remembered between launches. Orange stays the default.
- Animated launch screen.
- Customer records: add, edit, archive and restore customers with a name, phone number and an optional address and note. The Customers tab lists them with search by name or phone. Pick a customer when making a sale, or add one from the cart; the customer shows on the sale, in the sales history and on the receipt. A customer's screen shows their sales and what they have spent after returns, with buttons to call or message them. A phone number belongs to one customer per business.
- Udharo (credit): sell fully or partly on udharo to a chosen customer, as one of the ways to pay in the payment sheet. Each customer's balance goes up with udharo sales and down with repayments. Record a repayment with the amount, how it was paid, the date and an optional note; it is added to that cash, wallet or bank balance. A customer's screen shows what they owe and their udharo history with the balance after each entry. The Customers tab shows the total to collect and lists the customers who owe money, largest first. A return from an udharo sale first comes off what the customer still owes, and only the rest is given back.
- Expenses: record rent, salaries, bills and other costs with the amount, category, date, how it was paid and an optional note, from Expenses in the More tab. Five categories are built in (Rent, Salaries, Utilities, Transport and Other) and you can add, edit, archive, restore and delete your own with an icon and colour. Filter by period and category, see the total and where the money went by category, and edit or delete any expense. An expense is taken out of the cash, wallet or bank balance it was paid from.
- Automated quality gates (lint, type checking and tests) on pull requests.
- Apache License 2.0.

### Changed

### Fixed

### Removed

### Security
