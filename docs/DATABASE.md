# Database

Karvi stores everything in a single SQLite database, `karvi.db`, on the device. It is opened with [expo-sqlite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) in `src/database/db.ts`.

On every launch the app:

1. opens the database and enables WAL journal mode,
2. enables foreign keys (`PRAGMA foreign_keys = ON`),
3. runs any migrations newer than the stored `database_version`,
4. runs any seeds newer than the stored `seed_version`.

## Tables

The schema below is the result of migrations 1 to 17.

```
owners ──< businesses ──< categories >── category_templates
                │              │
                ├────< products >── units
                │        (category optional)
                │            │
                ├────< stock_movements >── sales (optional)
                │
                ├────< customers ──< credit_payments >── banks (optional)
                │        │
                ├────< sales >── customers (optional)
                │        │
                │        ├──< sale_items >── products
                │        │
                │        ├──< sale_payments >── banks (optional)
                │        │
                │        └──< sale_returns ──< sale_return_items >── sale_items
                │                 │
                │                 └── banks (optional)
                │
                ├────< banks
                │
                ├────< expenses >── expense_categories (built in, or the business's own)
                │        │
                │        └── banks (optional)
                │
                └────< balance_adjustments >── banks (optional)
```

### `app_metadata`

Key-value settings for the app itself.

| Column | Type | Notes |
| --- | --- | --- |
| `key` | TEXT | Primary key. |
| `value` | TEXT | |

Keys in use: `database_version`, `seed_version`, `onboarding_completed`, `active_business_id`, `receipt_folder_uri` (the folder the user allowed for saving receipts on Android).

### `owners`

The person who owns one or more businesses.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | UUID, primary key. |
| `name`, `phone`, `email` | TEXT | Optional. |
| `created_at`, `updated_at` | TEXT | ISO 8601. |

### `businesses`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | UUID, primary key. |
| `owner_id` | TEXT | References `owners(id)`, `ON DELETE SET NULL`. |
| `name` | TEXT | Required. |
| `business_type` | TEXT | One of the values in `src/domain/business-type.ts`, such as `grocery_general_store`. |
| `phone`, `email`, `address` | TEXT | Optional. |
| `country` | TEXT | Default `NP`. |
| `currency` | TEXT | Default `NPR`. |
| `timezone` | TEXT | Default `Asia/Kathmandu`. |
| `tax_enabled` | INTEGER | 0 or 1. |
| `default_tax_rate` | REAL | `NULL` or 0 to 100. |
| `stock_tracking_enabled`, `low_stock_alert_enabled` | INTEGER | 0 or 1, default 1. |
| `onboarding_completed` | INTEGER | 0 or 1. |
| `created_at`, `updated_at` | TEXT | ISO 8601. |

### `category_templates`

Reference data: suggested categories for each business type, seeded by the app.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Stable key such as `tpl_grocery_general_store_beverages`, primary key. |
| `business_type` | TEXT | |
| `name`, `description`, `icon`, `color` | TEXT | |
| `sort_order` | INTEGER | |
| `created_at` | TEXT | |

### `categories`

Business-owned. Created from templates during onboarding, or by the user.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | UUID, primary key. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE CASCADE`. |
| `template_id` | TEXT | References `category_templates(id)`, `ON DELETE SET NULL`. `NULL` for custom categories. |
| `name` | TEXT | Required. |
| `description`, `icon`, `color` | TEXT | |
| `is_default` | INTEGER | 1 when created from a template. |
| `is_active` | INTEGER | 0 when archived. |
| `created_at`, `updated_at` | TEXT | |

### `units`

Reference data shared by all businesses, such as piece, kilogram and litre. The fifteen default units are seeded with stable IDs such as `unit_piece`. Owners can add custom units, which are also shared by all businesses. Unit names are unique regardless of case, which the unit service enforces. Built-in units cannot be edited, archived or deleted, and a custom unit that any product references cannot be deleted.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key. Seeded units use stable keys. Custom units use UUIDs. |
| `name`, `symbol` | TEXT | |
| `unit_type` | TEXT | `count`, `weight`, `volume`, `length` or `packaging`. |
| `is_default` | INTEGER | 1 for built-in units, 0 for custom units. |
| `is_active` | INTEGER | 0 when archived. |
| `created_at`, `updated_at` | TEXT | |

### `products`

Business-owned.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | UUID, primary key. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `category_id` | TEXT | Optional. References `categories(id)`, `ON DELETE SET NULL`. |
| `unit_id` | TEXT | References `units(id)`, `ON DELETE RESTRICT`. |
| `name` | TEXT | Required. |
| `sku`, `barcode` | TEXT | Optional, never blank. Unique per business, case-insensitive. |
| `description` | TEXT | |
| `cost_price`, `selling_price` | INTEGER | Minor units (for example paisa). Never negative. |
| `image_uri` | TEXT | Local file URI. The form field is hidden for now. |
| `track_stock` | INTEGER | 0 or 1. |
| `stock_quantity` | INTEGER | Stock on hand in thousandths of the product's unit, so 1.5 kg is stored as 1500. Defaults to 0. Set from the opening stock when the product is created. After that it only changes through a stock adjustment, which writes a `stock_movements` row in the same transaction; editing a product never changes it. |
| `low_stock_level` | INTEGER | Optional, in thousandths of the product's unit. Never negative. An active, stock-tracked product is low on stock when `stock_quantity <= low_stock_level`. Empty means no alert for this product. |
| `is_active` | INTEGER | 0 when archived. |
| `created_at`, `updated_at` | TEXT | |

### `stock_movements`

Business-owned. One row for every change to a product's stock, so the rows for a product always add up to its `stock_quantity`. Rows are never edited or deleted.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key. UUID, except rows created by migration 6, which use a random 32-character hex string. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `product_id` | TEXT | References `products(id)`, `ON DELETE RESTRICT`. |
| `reason` | TEXT | `opening`, `received`, `damaged`, `expired`, `lost`, `correction`, `sale` or `return`. Never blank. |
| `quantity_change` | INTEGER | Thousandths of the product's unit. Positive adds stock, negative removes it. Never zero. |
| `quantity_after` | INTEGER | The product's stock right after this change. |
| `note` | TEXT | Optional. |
| `sale_id` | TEXT | References `sales(id)`, `ON DELETE RESTRICT`. Set on `sale` and `return` movements, empty otherwise. |
| `sale_return_id` | TEXT | References `sale_returns(id)`, `ON DELETE RESTRICT`. Set on `return` movements, empty otherwise. |
| `created_at` | TEXT | |

### `sales`

Business-owned. One row per completed sale. Rows are never edited or deleted.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `sale_number` | INTEGER | Counts up from 1 for each business. Unique per business. |
| `item_count` | INTEGER | Number of lines. At least 1. |
| `subtotal` | INTEGER | Sum of the line totals, after line discounts, in minor units. |
| `discount_type` | TEXT | `amount` or `percent` for a discount on the whole sale. Empty when there is none. |
| `discount_value` | INTEGER | What was entered: minor units for `amount`, hundredths of a percent for `percent`, so 12.5% is 1250. 0 when there is no discount. |
| `discount_amount` | INTEGER | The discount on the whole sale in minor units. Never more than `subtotal`. |
| `tax_rate` | INTEGER | The tax rate used for this sale, in hundredths of a percent, so 13% is 1300. 0 when no tax was charged. Copied from the business when the sale is made. |
| `tax_amount` | INTEGER | Tax in minor units, worked out on `subtotal` minus `discount_amount` and rounded to the nearest minor unit. |
| `total` | INTEGER | Amount to pay, in minor units: `subtotal` minus `discount_amount` plus `tax_amount`. |
| `customer_id` | TEXT | References `customers(id)`, `ON DELETE RESTRICT`. Optional. Only an active customer of the same business can be chosen. |
| `created_at` | TEXT | When the sale was completed. |

How the sale was paid is in `sale_payments`.

### `sale_payments`

How a sale was paid. One row per payment method used, so a bill can be split, for example 3,000 by eSewa and 2,000 in cash, or 3,000 in cash and 2,000 on udharo. The amounts of a sale's rows add up to its `total`. Rows are never edited or deleted.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `sale_id` | TEXT | References `sales(id)`, `ON DELETE RESTRICT`. |
| `method` | TEXT | `cash`, `wallet`, `bank_transfer` or `credit`. `credit` is udharo: not paid yet and added to what the sale's customer owes. At most one `credit` row per sale, and only for a sale with a customer. |
| `wallet` | TEXT | `esewa` or `khalti`. Set only, and always, for `wallet`. |
| `bank_id` | TEXT | References `banks(id)`, `ON DELETE RESTRICT`. Set only, and always, for `bank_transfer`. |
| `amount` | INTEGER | Minor units. Not negative. |
| `position` | INTEGER | Order of the payment in the sale. |

### `sale_items`

The lines of a sale. They belong to the business through `sale_id`. Each line copies what it needs from the product, so later edits to a product never change a past sale.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `sale_id` | TEXT | References `sales(id)`, `ON DELETE RESTRICT`. |
| `product_id` | TEXT | References `products(id)`, `ON DELETE RESTRICT`. |
| `product_name` | TEXT | The product's name when it was sold. |
| `unit_symbol` | TEXT | The unit symbol when it was sold. Optional. |
| `quantity` | INTEGER | Thousandths of the unit. Above zero. |
| `unit_price` | INTEGER | Selling price when it was sold, in minor units. |
| `cost_price` | INTEGER | Cost price when it was sold, kept for profit reports. |
| `discount_type` | TEXT | `amount` or `percent` for a discount on this line. Empty when there is none. |
| `discount_value` | INTEGER | What was entered, stored like `sales.discount_value`. |
| `discount_amount` | INTEGER | The discount on this line in minor units. |
| `line_total` | INTEGER | `unit_price` times `quantity`, rounded to the nearest minor unit, minus `discount_amount`. |
| `position` | INTEGER | Order of the line in the sale. |

### `sale_returns`

Business-owned. Items a customer brought back from a sale, and the money given back. Returns are never edited or deleted, and the sale they belong to is never changed.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `sale_id` | TEXT | References `sales(id)`, `ON DELETE RESTRICT`. |
| `return_number` | INTEGER | Starts at 1 for each business. Unique per business. |
| `item_count` | INTEGER | Number of lines returned. Above 0. |
| `refund_amount` | INTEGER | Value of the return, in minor units. The refunds of a sale never add up to more than its `total`. |
| `credit_amount` | INTEGER | The part of `refund_amount` taken off what the customer owes instead of being given back. Never more than the udharo left on the sale or the customer's balance. 0 for sales without udharo. |
| `refund_method` | TEXT | How the rest (`refund_amount` minus `credit_amount`) was given back: `cash`, `wallet` or `bank_transfer`. `cash` when nothing was given back. |
| `wallet` | TEXT | `esewa` or `khalti`. Set only, and always, for `wallet`. |
| `bank_id` | TEXT | References `banks(id)`, `ON DELETE RESTRICT`. Set only, and always, for `bank_transfer`. |
| `note` | TEXT | Optional reason for the return. |
| `created_at` | TEXT | When the return was made. |

### `sale_return_items`

The lines of a return. The quantities returned from a sale line never add up to more than was sold.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `return_id` | TEXT | References `sale_returns(id)`, `ON DELETE RESTRICT`. |
| `sale_item_id` | TEXT | References `sale_items(id)`, `ON DELETE RESTRICT`. The product name and unit come from this line. |
| `product_id` | TEXT | References `products(id)`, `ON DELETE RESTRICT`. |
| `quantity` | INTEGER | Thousandths, like `sale_items.quantity`. Above 0. |
| `amount` | INTEGER | This line's part of the refund, in minor units. |
| `position` | INTEGER | Order of the line in the return. |

### `banks`

Business-owned. The bank accounts customers transfer money to. Banks are archived, never deleted, so old sales keep theirs.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `name` | TEXT | Required. Usually picked from the list of Nepali banks in `src/domain/nepal-banks.ts`. |
| `account_number` | TEXT | Optional. The name and account number together are unique per business, ignoring case. |
| `is_active` | INTEGER | 0 when archived. Archived banks can't be chosen for new sales. |
| `created_at`, `updated_at` | TEXT | |

### `customers`

Business-owned. People the business sells to. Customers are archived, never deleted, so their sales keep them. What a customer has spent is worked out from their sales and returns; it is not stored.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `name` | TEXT | Required. |
| `phone` | TEXT | Required. Stored as digits with an optional leading `+`, such as `9841234567`. Unique per business, archived customers included. |
| `address`, `note` | TEXT | Optional. |
| `is_active` | INTEGER | 0 when archived. Archived customers can't be chosen for new sales. |
| `created_at`, `updated_at` | TEXT | |

### `credit_payments`

Business-owned. Money a customer paid back towards their udharo. Rows are never edited or deleted. What a customer owes is their `credit` sale payments, minus the `credit_amount` of returns from their sales, minus these rows; it is not stored and never goes below zero, because a payment can't be more than the balance.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `customer_id` | TEXT | References `customers(id)`, `ON DELETE RESTRICT`. Archived customers can still pay. |
| `amount` | INTEGER | Minor units. Above 0. |
| `method` | TEXT | `cash`, `wallet` or `bank_transfer`. The payment is added to that balance. |
| `wallet` | TEXT | `esewa` or `khalti`. Set only, and always, for `wallet`. |
| `bank_id` | TEXT | References `banks(id)`, `ON DELETE RESTRICT`. Set only, and always, for `bank_transfer`. |
| `note` | TEXT | Optional. |
| `paid_at` | TEXT | When the money was received: the time of saving for today, or midday of an earlier day chosen by the owner, up to a year back. |
| `created_at` | TEXT | When it was recorded. |

### `expense_categories`

Groups for expenses. Built-in categories (Rent, Salaries, Utilities, Transport and Other) are shared by every business, have no `business_id` and can't be changed; they are added by a seed. Each business can add its own.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key. Built-in categories use stable keys such as `expcat_rent`; custom ones use UUIDs. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. `NULL` for built-in categories. |
| `name` | TEXT | Required. Unique per business, ignoring case, and can't repeat a built-in name. |
| `icon`, `color` | TEXT | From the same icons and colours as product categories. |
| `is_default` | INTEGER | 1 for built-in categories, which always have no `business_id`. |
| `is_active` | INTEGER | 0 when archived. Archived categories can't be chosen for new expenses. A custom category can be deleted only when no expense uses it. |
| `created_at`, `updated_at` | TEXT | |

### `expenses`

Business-owned. Money spent on running the business. Expenses can be edited and deleted, and balances follow.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `category_id` | TEXT | References `expense_categories(id)`, `ON DELETE RESTRICT`. A built-in category or one of the business's own. |
| `amount` | INTEGER | Minor units. Above 0. |
| `method` | TEXT | `cash`, `wallet` or `bank_transfer`: the balance it was paid from. |
| `wallet` | TEXT | `esewa` or `khalti`. Set only, and always, for `wallet`. |
| `bank_id` | TEXT | References `banks(id)`, `ON DELETE RESTRICT`. Set only, and always, for `bank_transfer`. |
| `note` | TEXT | Optional. |
| `spent_at` | TEXT | When it was spent: the time of saving for today, or midday of an earlier day, up to a year back. Kept when an edit doesn't change the day. |
| `created_at`, `updated_at` | TEXT | |

### `balance_adjustments`

Business-owned. Opening balances, and money added to or taken out of the cash, a wallet or a bank balance by hand. Adjustments are never edited or deleted; an opening balance is replaced when it is set again. A balance is the sum of the sales paid that way, minus the refunds given that way, plus the udharo repaid that way, minus the expenses paid that way, plus these rows; it is not stored. Udharo sales are not money received, so they are not in any balance.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT | Primary key, UUID. |
| `business_id` | TEXT | References `businesses(id)`, `ON DELETE RESTRICT`. |
| `kind` | TEXT | `adjustment` or `opening`. At most one `opening` row per account. |
| `method` | TEXT | `cash`, `wallet` or `bank_transfer`. |
| `wallet` | TEXT | `esewa` or `khalti`. Set only, and always, for `wallet`. |
| `bank_id` | TEXT | References `banks(id)`, `ON DELETE RESTRICT`. Set only, and always, for `bank_transfer`. |
| `amount` | INTEGER | Minor units. Positive adds money, negative takes it out. Never 0. Always above 0 for an opening balance. |
| `note` | TEXT | Optional. |
| `created_at` | TEXT | |

## Identifiers

- Business-owned records (owners, businesses, categories, products, stock movements) use UUID v4 strings from `expo-crypto`, generated on the device. They stay unique across devices, which matters once sync is added.
- Seeded reference data (units and category templates) uses readable, stable keys, so seeds can be re-run safely with `INSERT OR IGNORE` and migrations can refer to them.

## Business Ownership

Every business-owned table has a `business_id` column. Repositories filter every read and write by it, and services check that related records, such as a product's category, belong to the same business. See [Business data isolation](ARCHITECTURE.md#business-data-isolation).

## Indexes

| Table | Index | Purpose |
| --- | --- | --- |
| `businesses` | `idx_businesses_owner (owner_id)` | Businesses of an owner. |
| `category_templates` | `idx_category_templates_type (business_type, sort_order)` | Templates for a business type, in order. |
| `categories` | `idx_categories_business_active (business_id, is_active)` | Active or archived categories of a business. |
| `categories` | `idx_categories_template (template_id)` | Foreign key lookups. |
| `categories` | `idx_categories_business_template` unique `(business_id, template_id)` where `template_id` is not null | Each template is copied at most once per business. |
| `units` | `idx_units_type_active (unit_type, is_active)` | Units by type. |
| `products` | `products_business_id_idx`, `products_category_id_idx`, `products_unit_id_idx` | Foreign key lookups. |
| `products` | `products_business_active_idx (business_id, is_active)` | Active or archived products. |
| `products` | `products_business_name_idx (business_id, name COLLATE NOCASE)` | Sorting and searching by name. |
| `products` | `products_business_sku_idx`, `products_business_barcode_idx` unique, `COLLATE NOCASE` | Unique SKU and barcode per business. |
| `stock_movements` | `stock_movements_product_idx (product_id, created_at)` | A product's history, newest first. |
| `stock_movements` | `stock_movements_business_idx (business_id, created_at)` | A business's stock changes over time. |
| `stock_movements` | `stock_movements_sale_idx (sale_id)` | The stock changes of a sale. |
| `stock_movements` | `stock_movements_sale_return_idx (sale_return_id)` | The stock changes of a return. |
| `sales` | `sales_business_number_idx (business_id, sale_number)` unique | One sale number per business. |
| `sales` | `sales_business_created_idx (business_id, created_at)` | Recent sales and totals for a day. |
| `sales` | `sales_customer_idx (customer_id, created_at)` | A customer's sales. |
| `customers` | `customers_business_phone_idx (business_id, phone)` unique | One customer per phone number. |
| `customers` | `customers_business_name_idx (business_id, is_active, name COLLATE NOCASE)` | The customer list, by name. |
| `sale_payments` | `sale_payments_sale_idx (sale_id, position)` | The payments of a sale, in order. |
| `sale_payments` | `sale_payments_bank_idx (bank_id)` | Payments into a bank. |
| `sale_payments` | `sale_payments_credit_idx (sale_id)` where `method = 'credit'` | Udharo sales, for customer balances. |
| `credit_payments` | `credit_payments_customer_idx (customer_id, paid_at)` | A customer's repayments, for balances and history. |
| `credit_payments` | `credit_payments_business_idx (business_id, paid_at)` | Repayments over time. |
| `credit_payments` | `credit_payments_bank_idx (bank_id)` | Repayments into a bank. |
| `expense_categories` | `expense_categories_name_idx` unique `(COALESCE(business_id, ''), name COLLATE NOCASE)` | One category per name. |
| `expenses` | `expenses_business_spent_idx (business_id, spent_at)` | Expenses for a period. |
| `expenses` | `expenses_category_idx (category_id, spent_at)` | Expenses in a category. |
| `expenses` | `expenses_bank_idx (bank_id)` | Expenses paid from a bank. |
| `sale_items` | `sale_items_sale_idx (sale_id, position)` | The lines of a sale, in order. |
| `sale_items` | `sale_items_product_idx (product_id)` | Sales of a product. |
| `sale_returns` | `sale_returns_business_number_idx (business_id, return_number)` | Unique. Return numbers per business. |
| `sale_returns` | `sale_returns_sale_idx (sale_id, created_at)` | The returns of a sale. |
| `sale_returns` | `sale_returns_business_created_idx (business_id, created_at)` | Refunds over time. |
| `sale_return_items` | `sale_return_items_return_idx (return_id, position)` | The lines of a return, in order. |
| `sale_return_items` | `sale_return_items_sale_item_idx (sale_item_id)` | How much of a sale line was returned. |
| `banks` | `banks_business_account_idx` unique `(business_id, name COLLATE NOCASE, COALESCE(account_number, ''))` | One account per bank and account number. |
| `balance_adjustments` | `balance_adjustments_business_idx (business_id, created_at)` | Recent adjustments. |
| `balance_adjustments` | `balance_adjustments_opening_idx` unique `(business_id, method, wallet, bank_id)` where `kind = 'opening'` | One opening balance per account. |

## Data Integrity

- Foreign keys are enforced on every connection.
- `CHECK` constraints keep booleans to 0 or 1, prices non-negative, tax rates within 0 to 100 and SKUs and barcodes non-blank.
- `stock_quantity` has no `CHECK` constraint. The services only accept an opening stock of zero or more and refuse an adjustment or a sale that would take stock below zero.
- `stock_movements.reason` has no list of allowed values in the schema. The stock service accepts every reason above except `sale` and `return`, which only the sale and return services write.
- Stock is never written directly. The stock service and the sale service update `products.stock_quantity` and insert the matching `stock_movements` row in one transaction.
- A sale, its lines and its stock changes are written in one transaction. If any line fails, nothing is saved. The same goes for a return.
- Sales are never edited or deleted. A return is recorded in `sale_returns` instead.
- Services validate with Zod before writing, and translate constraint errors into readable messages.
- Multi-step writes run inside a transaction.
- Before deleting a product, the service counts rows in any table with a foreign key to `products` and refuses if any exist. This keeps working as new tables are added. A product with stock history or sales can therefore be archived but not deleted.

## Migrations

Migrations live in `src/database/migrations/`:

| Version | File | What it does |
| --- | --- | --- |
| 1 | `001_initial_schema.ts` | `app_metadata`, `businesses`, `categories` and `units`. |
| 2 | `002_category_templates.ts` | Adds `category_templates`, renames legacy business types and rebuilds `categories` with a `template_id` link, keeping existing rows. |
| 3 | `003_owners.ts` | Adds `owners`, moves each business's owner details into a linked owner and drops `businesses.owner_name`. |
| 4 | `004_products.ts` | Adds `products` and its indexes. |
| 5 | `005_product_stock.ts` | Adds `products.stock_quantity`, starting existing products at 0. |
| 6 | `006_stock_movements.ts` | Adds `stock_movements` and gives every product that already has stock an `opening` movement. |
| 7 | `007_product_low_stock_level.ts` | Adds `products.low_stock_level`, empty for existing products. |
| 8 | `008_sales.ts` | Adds `sales` and `sale_items`, and `stock_movements.sale_id`, empty for existing movements. |
| 9 | `009_sale_discounts.ts` | Adds the discount columns to `sales` and `sale_items`. Existing sales have no discount. |
| 10 | `010_sale_tax.ts` | Adds `sales.tax_rate` and `sales.tax_amount`. Existing sales have no tax. |
| 11 | `011_sale_payments.ts` | Adds `banks`, `balance_adjustments`, `sales.payment_method`, `sales.wallet` and `sales.bank_id`. Existing sales are recorded as cash. |
| 12 | `012_payment_wallets.ts` | Repairs databases that ran an earlier development version of migration 11, which had an `online` method instead of wallets: rebuilds `sales` and `balance_adjustments`, turns `online` into eSewa and lets two accounts share a bank name. Does nothing on other databases. |
| 13 | `013_sale_payment_splits.ts` | Adds `sale_payments` so one sale can be paid in several ways. Each existing sale gets one payment for its whole total, and `sales` is rebuilt without `payment_method`, `wallet` and `bank_id`. |
| 14 | `014_sale_returns.ts` | Adds `sale_returns`, `sale_return_items` and `stock_movements.sale_return_id`. Existing data is unchanged. |
| 15 | `015_customers.ts` | Adds `customers` and `sales.customer_id`. Existing sales have no customer. |
| 16 | `016_customer_credit.ts` | Rebuilds `sale_payments` so `method` can be `credit`, adds `sale_returns.credit_amount` (0 for existing returns) and `credit_payments`. Existing payments are copied unchanged. |
| 17 | `017_expenses.ts` | Adds `expense_categories` and `expenses`. |

How they run (`migrations/index.ts`):

- The current version is stored in `app_metadata.database_version`.
- Each migration newer than that version runs in its own transaction, together with the version update. If it fails, nothing from it is kept and the app shows the startup error screen.
- Migrations always run in order and are never skipped.

### Writing a Migration

1. Create `00N_short_name.ts` exporting a `Migration` with the next `version` number.
2. Add it to the end of `MIGRATIONS` in `index.ts`.
3. Add any new table to `dropAllTables` in `initialize.ts` (used only by the developer reset).
4. Add a test in `src/database/__tests__/` that builds a database at the previous version with realistic data, runs the migration and checks the data survived. See `migration-003.test.ts`.
5. Update this document.

SQLite can't change a column's `CHECK` constraint in place, so a migration that has to rebuild a table sets `rebuildsTables: true`. The runner then turns foreign keys off around that migration, as SQLite requires for a rebuild, and runs `PRAGMA foreign_key_check` before committing, so a rebuild that breaks a reference is rolled back.

### Safe Migration Practices

- Never edit or reorder a merged migration. Devices in the field have already run it.
- To change a column or constraint, create a new table, copy the rows, drop the old table and rename, all in one migration. SQLite cannot alter most constraints in place.
- Never drop a column or table that holds user data until that data has been copied somewhere else.
- Keep migrations independent of app code that may change later. Use SQL and small local helpers.
- Test on a database created by the previous release, not only on a fresh one.

## Seeds

Seeds in `src/database/seeds/` insert reference data. They are versioned like migrations, using `app_metadata.seed_version`:

1. `default_units`: the fifteen default units.
2. `category_templates`: suggested categories for each business type.
3. `expense_categories`: the five built-in expense categories.

Seeds use `INSERT OR IGNORE` so they never overwrite rows.

## Backups

Karvi has no backup, export or restore feature yet. Data lives only in `karvi.db` on the device, so uninstalling the app or clearing its storage deletes it. Backup and cloud sync are on the [roadmap](ROADMAP.md).

In development builds, **Settings → Developer → Reset onboarding** wipes all local data and starts setup again. This option is not shown in production builds.
