# Architecture

Karvi is a single Expo app that runs entirely on the device. There is no server today: SQLite on the phone is the source of truth for every record.

```
┌─────────────────────────────────────────────────────────────┐
│ Routes            src/app/            Expo Router (file based) │
├─────────────────────────────────────────────────────────────┤
│ Screens & UI      src/features/*/screens, src/components/      │
├─────────────────────────────────────────────────────────────┤
│ State             src/stores/ (Zustand), src/features/*/hooks  │
├─────────────────────────────────────────────────────────────┤
│ Services          src/features/*/services, business.service   │
│                   validation and business rules               │
├─────────────────────────────────────────────────────────────┤
│ Repositories      src/database/repositories/   SQL only        │
├─────────────────────────────────────────────────────────────┤
│ Database          src/database/   adapter, migrations, seeds   │
│                   expo-sqlite  →  karvi.db on the device       │
└─────────────────────────────────────────────────────────────┘
```

Each layer only calls the layer below it. Screens never contain SQL, and repositories never contain UI or business rules.

## Folder Layout

| Path | Contents |
| --- | --- |
| `src/app/` | Routes only. Each file is a screen route and `_layout.tsx` files define navigators. Route files are thin and render a screen from `src/features/`. |
| `src/features/<feature>/` | Everything for one feature: `screens/`, `components/`, `hooks/`, `schemas/`, `services/` and `__tests__/`. |
| `src/components/` | Shared UI: `ui/` (buttons, text, cards, action sheet), `form/` (form fields, edit sheet), `navigation/`, `brand/`, `illustrations/`. |
| `src/stores/` | Zustand stores for state shared across screens. |
| `src/domain/` | Plain TypeScript types for businesses, owners, categories, units and products. |
| `src/database/` | SQLite access: adapter, migrations, seeds, repositories and row types. |
| `src/lib/` | Pure helpers: money, formatting, colours, validation, theme storage. |
| `src/constants/` | Colours, spacing, typography and brand constants. |
| `src/hooks/` | Shared hooks such as the active business and theme colours. |

## Navigation

Navigation uses [Expo Router](https://docs.expo.dev/router/introduction/) with typed routes.

- `src/app/_layout.tsx` loads fonts, initialises the database through the app store and shows the animated splash screen. It also hosts the shared action sheet above all screens.
- `src/components/navigation/root-stack.tsx` uses `Stack.Protected` to choose between two groups of screens:
  - Without a business: the `onboarding` flow.
  - With a business: the `(tabs)` group plus `settings`, `categories`, `units`, `business` and `product` stacks.
- `(tabs)` holds Home, Sales, Products, Customers and More. Inactive tabs are frozen so they do not re-render in the background.
- Forms for creating and editing records open as modal screens.

## Layers

### Screens and UI

Screens render data and collect input. They read state from hooks and stores, and call store actions for changes. They never import repositories or SQL.

### State

- **Zustand stores** in `src/stores/` hold state shared across screens: the active business and owner (`app-store`), categories, units, products and the action sheet. Store actions call services and then refresh or bump a revision so screens reload.
- **Feature hooks** such as `useProducts` handle screen-level reads like paginated, filtered product lists by calling services with the database handle.
- **Forms** use React Hook Form with Zod schemas through `@hookform/resolvers`.

### Services

Services in `src/features/*/services` and `src/features/business/business.service.ts` hold business rules. They:

- validate input against the feature's Zod schema,
- enforce rules the schema cannot, such as unique SKUs and barcodes within a business or that a category belongs to the same business,
- run multi-step writes inside a database transaction, such as creating a business, its owner and its default categories during onboarding,
- throw typed errors such as `ProductValidationError` that screens turn into field errors.

Every service function takes the `Database` and the `businessId` explicitly, which keeps them easy to test. Units are shared by all businesses, so the unit service takes only the `Database`.

### Repositories

Repositories in `src/database/repositories/` contain the SQL. They map rows (snake_case, integer booleans) to domain objects (camelCase, booleans) and back. Every function that touches business-owned data takes a `businessId` and filters by it.

### Database

- `db.ts` opens `karvi.db` with expo-sqlite, turns on WAL mode and initialises it once per app launch.
- `initialize.ts` enables foreign keys, runs pending migrations and then pending seeds.
- `adapters/expo-sqlite-adapter.ts` wraps expo-sqlite behind a small `Database` interface (`exec`, `run`, `getFirst`, `getAll`, `transaction`). Operations are queued so that transactions never interleave.
- Tests use the same interface backed by Node's built-in `node:sqlite`, so repositories, services and migrations are tested against a real SQLite engine.

See [DATABASE.md](DATABASE.md) for the schema.

## Business Data Isolation

A device can hold more than one business, and an owner can own several businesses. The schema and code are built for that from the start:

- Every business-owned table has a `business_id` column with a foreign key to `businesses`.
- Every repository query on that data filters by `business_id`.
- Services check that referenced records, such as a product's category, belong to the same business.
- Uniqueness, such as product SKUs and barcodes, is enforced per business.
- The active business ID is stored in `app_metadata` and loaded into the app store at startup.

There is no screen for switching businesses yet, but the store already supports it (`switchBusiness`).

## Validation

Validation happens in two places:

1. **Zod schemas** in `src/features/*/schemas` validate and normalise form input. The same schemas drive React Hook Form in the UI and are re-checked in services, so invalid data cannot be saved through any path.
2. **SQLite constraints** (`NOT NULL`, `CHECK`, foreign keys, unique indexes) are the last line of defence.

Money is handled as integer minor units (for example paisa for NPR) using `src/lib/money.ts`, so prices never suffer floating-point rounding. Stock quantities follow the same idea: they are integers in thousandths of a unit, handled by `src/lib/quantity.ts`, so 1.5 kg is stored as 1500. Stock only changes through the stock service in `src/features/stock/` and the sale service in `src/features/sales/`, which record a movement for every change.

### Sales

The cart lives in a Zustand store (`src/stores/cart-store.ts`) and is kept in memory only, so it survives moving between screens but not closing the app. It holds product ids and quantities; prices shown in the cart are refreshed from the database when the sale screen opens. Completing a sale goes through `completeSale` in `src/features/sales/services/sale.service.ts`, which reads each product again inside one transaction, prices the lines with `lineTotal` from `src/lib/money.ts`, saves the sale and its lines, reduces stock and writes a `sale` stock movement for each tracked product. Discounts are handled by `src/lib/discount.ts`: a discount is an amount in minor units or a percentage in hundredths of a percent, and `discountAmount` works out what it takes off without floating point. Line discounts come off each line first, and the sale discount then comes off the subtotal. The service rejects a discount that is larger than the line or sale it applies to. Tax is handled by `src/lib/tax.ts`. When the business has tax turned on and a default rate set, the service adds tax on top of the amount left after discounts and stores the rate with the sale. Product prices are treated as before tax. It refuses to sell more than is in stock, so stock never goes below zero. The sale screen only lists products that are in stock and caps each quantity at the stock on hand, but the service check is the one that counts.

A completed sale is never edited or deleted. Returns go through `returnItems` in `src/features/sales/services/sale-return.service.ts`, which writes a `sale_returns` row and its lines in one transaction and refuses to return more of a line than is left. The refund for each line is its share of what the customer paid, so sale discounts and tax are shared out (`planRefund` in `src/domain/sale-return.ts`); the return that brings the sale back to nothing refunds exactly what is left, so rounding never gives back more than the total. Stock goes back, with a `return` stock movement, only for products the sale took out of stock. A refund is recorded against cash, a wallet or a bank and is subtracted from that balance. The sales history (`/sale/history`) pages through `listSales`, which searches by sale number or product name and filters by date. Receipts are PDFs. `saleReceiptHtml` in `src/features/sales/receipt-html.ts` builds the page, escaping everything the owner typed, and `src/features/sales/receipt-pdf.ts` turns it into a PDF with `expo-print`. The PDF comes back as base64 and is written to `Receipt-Sale-<number>.pdf` in the app's own cache folder, because the file `expo-print` writes is outside the folders `expo-file-system` may read in Expo Go. The Karvi logo is drawn from the same geometry as the in-app mark (`karviMarkSvg` in `src/components/brand/mark-svg.ts`). Sharing uses `expo-sharing`. Downloading on Android needs no storage permission: the user grants access to one folder with `Directory.pickDirectoryAsync` from `expo-file-system`, which keeps the grant across restarts. Its URI is saved in `app_metadata` under `receipt_folder_uri` and reused. If the folder is gone or a write fails because access was removed, the saved folder is forgotten and `use-receipt-actions.ts` asks the user to choose a folder again; closing the picker is treated as no permission and offers to try again; iOS has no shared downloads folder, so it opens the share sheet, where Save to Files is offered.

### Customers

Customers are business-owned and go through `src/features/customers/services/customer.service.ts`. Phone numbers are cleaned by the form schema to digits with an optional leading `+`, so "984-100-0000" and "9841000000" are the same customer, and a number already used by another customer of the business, archived or not, is refused with `CustomerPhoneTakenError`. The list is paged and searches the name or the phone; a search made only of digits and phone punctuation matches the phone digits. Sale count, amount spent after returns and the last sale date are worked out in the query, not stored. The customer for a sale sits in the cart store and is cleared with the cart. `completeSale` checks it is an active customer of the same business before saving `sales.customer_id`. Sales read the customer's name and phone with a join, so the sales history can be searched by customer and receipts show who bought.

Udharo (credit) is a sale payment with method `credit`, so a sale can be fully on credit or split between money and credit with the same payment sheet; `completeSale` refuses it without a customer and allows one `credit` line per sale. It is not money received, so the cash, wallet and bank totals leave it out; the Sales tab shows it as its own row. Repayments go through `recordCreditPayment` in `src/features/customers/services/credit.service.ts`, which refuses more than the customer owes, a date in the future or over a year back, and an archived bank; the payment counts towards the cash, wallet or bank balance it was paid into. A customer's balance is worked out in SQL (`CUSTOMER_BALANCE_SQL` in `credit.repository.ts`) from credit sales, returns and repayments. The udharo history is one query over all three, newest first, with the balance after each entry from a window function. When items from an udharo sale come back, `splitRefund` in `src/domain/credit.ts` takes the refund off what the customer still owes first, up to the udharo left on that sale, and only the rest is given back; the part taken off is stored in `sale_returns.credit_amount`.

### Expenses

Expenses go through `src/features/expenses/services/expense.service.ts`. Built-in expense categories are seeded with stable keys and no `business_id`, so every business shares them; custom categories belong to one business, and a category name can't repeat a built-in one or another of the business's own. Built-in categories can't be edited, archived or deleted, and a custom one can be deleted only while no expense uses it. An expense records the balance it was paid from (cash, a wallet or a bank), and `getBalances` subtracts expenses from those balances, so editing or deleting an expense moves the money back. The Expenses screen (`/expenses`) filters by period (`periodRange` in `src/domain/expense.ts`) and category, and shows the total with a breakdown by category from one grouped query. The day stepper used for dates (`DateStepper` in `src/components/form`) is shared with udharo payments.

### Payments

The app records how a sale was paid but never takes a payment. Each sale has one or more payments in `sale_payments`, so a bill can be split between methods, up to four. A payment has a method (`cash`, `wallet` or `bank_transfer`, listed in `src/domain/payment.ts`), the wallet (`esewa` or `khalti`) for a wallet payment, the bank for a bank transfer, and an amount. A single payment can leave its amount out and covers the whole total. `completeSale` refuses split payments that don't add up to the total it works out. Banks are picked from the list of Nepali commercial and development banks in `src/domain/nepal-banks.ts`, with an "Other bank" choice for anything missing. `completeSale` checks that the bank belongs to the business and is not archived. Banks and balances live in `src/features/payments/`. A balance is not stored: `getBalances` in `balance.service.ts` adds up the sales and the balance adjustments for cash, each wallet and each bank every time it is read, so it can never drift from the records. An adjustment is a signed amount with an optional note, used for cash taken out or money moved between accounts. An opening balance is a balance adjustment of kind `opening`. Each account has at most one, and setting it again replaces it. Banks are kept in a Zustand store (`src/stores/bank-store.ts`) for the active business; `src/stores/balance-store.ts` saves adjustments and tells the balance screens to reload.

### Themes

A theme is two independent choices: a color theme (Orange, Green or Blue) and an appearance (Light, Dark or System). All palettes live in `Themes` in `src/constants/colors.ts`, one light and one dark set per color theme, with the same keys. `ThemeProvider` holds both choices and components read the current palette through `useThemeColors`, so a change re-renders the app without a restart. Components never use fixed colors for anything that depends on the theme.

Both choices are saved on the device with `src/lib/theme-storage.ts` (the SQLite key-value store, or `localStorage` on web) and read synchronously when the app starts, so the saved theme is applied on the first frame. A missing or unknown value falls back to Orange and System.

To add a color theme, add its light and dark palettes to `Themes` and its name to `COLOR_THEMES` and `COLOR_THEME_LABELS`. The settings screen and the palette tests pick it up from there.

The launch screen, the brand mark, the onboarding illustrations, the app icon and the notification color are part of the brand and stay orange.

### Notifications

Karvi has no server, so notifications are local: the app creates them on the device with `expo-notifications`, wrapped by `src/lib/notifications.ts` (a no-op on web). The stock service reports when an adjustment removes stock and leaves a product at or below its low stock level, and the product store then shows a low stock notification if the business has stock tracking and low stock alerts on and the device allows notifications. Because stock only changes inside the app, these appear while the app is in use. Tapping one opens the product through the `url` in the notification data, handled in the root layout.

## Offline-First Design

- All reads and writes go to the local database. No feature needs a network connection.
- IDs for business-owned records are UUIDs generated on the device (`expo-crypto`), so records can later be synced without ID collisions.
- Every row has `created_at` and `updated_at` timestamps in ISO 8601 format.
- Records are archived (`is_active = 0`) rather than deleted wherever history matters. The app only offers to delete a product once it is archived, and the service refuses to delete a product that other records still reference.

## Future Backend Integration (Planned)

A backend and cloud sync are planned but not implemented, and no network code exists in the app today. The current design keeps that door open:

- **Repositories are the boundary.** Sync can be added beneath or beside them without changing screens or services.
- **UUIDs and timestamps** on every business-owned row allow records created offline on several devices to be merged later.
- **Owners are separate from businesses**, ready for accounts that span several businesses or outlets.

Details such as conflict resolution, deleted-record tracking and authentication will be designed when that work starts. See the [roadmap](ROADMAP.md).
