# ALI STORE — Gaza Operations & Admin Requirements

**Document status:** Requirements baseline and code-review snapshot  
**Reviewed:** 2026-12-22 (updated after latest admin PR validation)  
**Target market:** Gaza Strip, Palestine  
**Product model:** B2C, single merchant  
**Implementation status:** This document records approved requirements and verified gaps. It does not claim that the required features are implemented.

## 1. Business scope and non-goals

ALI STORE sells products directly to customers in Gaza. The store owns and manages the inventory after goods are physically purchased from suppliers and received.

The operating model is **manual procurement + store-owned stock**, not supplier dropshipping:

- Staff record suppliers and purchases manually.
- Goods enter sellable inventory only after physical receipt is confirmed.
- Customer sales reduce available stock automatically.
- Returns and cancellations create traceable compensating inventory and accounting transactions.
- Supplier records are internal procurement records only.

Actors remain **Customer** and **Admin**. Supplier accounts, supplier dashboards, vendor storefronts, seller roles, marketplace behavior, commissions, and payouts are out of scope. Admin employees who perform operations must be identified in the audit trail by their authenticated Admin identity; introducing a separate staff role requires a separate approval.

Supplier API inventory synchronization and automatic supplier fulfillment are not part of the target operating model. Existing integrations must not be assumed to be needed merely because they exist in the current code.

## 1.1 Confirmed business decisions

The following points were explicitly confirmed by the store owner and are fixed requirements for the current design:

- **Gaza is the target market.** The store is a single-merchant B2C business selling to customers in the Gaza Strip.
- **Suppliers are physical, local suppliers.** Staff enter supplier details and purchasing transactions manually. Suppliers do not receive accounts or access to an admin/supplier portal.
- **The store owns its stock.** Goods are purchased from suppliers and become store inventory after physical receipt is recorded. Normal customer orders do not trigger supplier availability checks or remote supplier fulfillment.
- **Stock is deducted when the customer purchase/order is successfully recorded.** The deduction must be atomic and idempotent; retries must not double-deduct. The final implementation may keep a separate reservation/available quantity for concurrent checkout, but the customer-visible available balance must decrease immediately.
- **Purchasing records include wholesale cost and supplier balances.** The system must record how much was purchased, how much was paid, and how much remains owed to each supplier.
- **Sales are managed in monthly spreadsheet-like registers.** Staff must be able to choose a month, search by the original sale date and customer name, and see the sold products and quantities. This is a sales register, not a mandatory customer-profile workspace.
- **Returns use a separate register.** Staff find the original sale by sale date and customer, select the exact product line(s) and return quantities, and can record partial or full returns.
- **A return must not delete the original sale.** The original row remains in its original month and is marked partially returned or fully returned; the return is also automatically listed in the Returns register and linked to the original sale.
- **Returned goods update inventory automatically after physical receipt and inspection.** Sellable goods return to sellable inventory; damaged or unsellable goods are recorded separately and do not become available for resale.
- **Accounting must distinguish sales, wholesale cost, supplier amounts owed, cash actually collected, returns/refunds, expenses, and profit.** An order total is not treated as collected cash merely because an order exists.
- **No marketplace model is permitted.** Supplier records are internal procurement records; there are no sellers, supplier accounts, commissions, or supplier payouts.

The following decisions are **not** confirmed and must not be guessed: the default store currency, inventory costing method (FIFO or weighted average), delivery operating model/fees, offline in-person sales entry, and launch support for local electronic wallets.


## 2. Core operating workflows

### 2.1 Supplier records

The Admin must be able to create, view, edit, search, and deactivate an internal supplier record.

Minimum fields:
- Supplier name (required).
- Phone number (optional until confirmed as mandatory).
- Physical address / governorate / area (optional until confirmed).
- Contact notes.
- Active / inactive status.

No supplier login, API credentials, or supplier-facing dashboard is required.

### 2.2 Manual purchasing and receiving

A purchase record must capture:
- Supplier.
- Purchase date and optional supplier invoice/reference number.
- Currency.
- Product lines.
- Quantity purchased per product.
- Wholesale unit cost and line total.
- Amount paid, payment date/method, and remaining supplier balance.
- Receiving status and the quantity physically received.

Stock must increase only when the goods are physically received and the receiving operation is confirmed. A purchase obligation and a physical receipt are separate facts. The system must support traceable corrections rather than silently overwriting history.

The system must preserve the cost of each purchase batch or another approved cost layer so that cost of goods sold (COGS) and supplier balances can be reconciled.

**Open decision:** Inventory costing method (FIFO or weighted-average cost) has not yet been selected. Do not hard-code either method without recording the decision.

### 2.3 Product and inventory management

Product management must support the existing catalogue functions plus:
- Product SKU / store identifier.
- Current selling price and currency.
- Supplier association for procurement history (not remote fulfilment).
- On-hand quantity, reserved quantity if retained by the final order model, sellable available quantity, and low-stock threshold.
- Stock movement history: opening balance, goods received, sale, cancellation reversal, customer return, damage/write-off, and approved manual adjustment.
- Actor, timestamp, reason, source document, product, quantity delta, and resulting balance for every movement.

An absolute balance edit may be available only as a controlled stock-count adjustment with a reason and audit record. It must not replace the normal receiving and sale workflows.

### 2.4 Customer sales and monthly sales register

Provide an Excel-like sales register with month selection and date range filtering.

Minimum columns:
- Sale / order date.
- Customer name.
- Customer phone where available.
- Order or sale reference.
- Product and SKU.
- Quantity.
- Unit sale price.
- Unit cost / wholesale cost used for COGS.
- Line total.
- Payment / collection status.
- Sale status: active, partially returned, fully returned, cancelled.

The register must support search by date, customer name, phone, and order reference. Existing website orders should flow into this register from the authoritative Backend order records; do not create duplicate sales rows for the same order.

**Open decision:** Whether Admin must also create records for offline / in-person sales has not yet been confirmed. Keep this out of implementation scope until approved.

### 2.5 Stock deduction on sale

After a customer order is successfully created, stock availability must decrease immediately and atomically for the ordered quantities. The operation must be safe under concurrent orders and retries:
- Reject a sale when sellable stock is insufficient.
- Use database locking / conditional updates so two customers cannot buy the same final unit.
- Make the stock deduction idempotent per order line.
- Record a sale movement tied to the order and line item.
- Do not count a retry as a second sale or second deduction.

If an order is cancelled before physical dispatch and the goods remain sellable, restore the relevant quantity through a separate reversal movement. Do not erase the original sale movement.

### 2.6 Returns register and partial returns

Provide a separate Returns section/register. The Admin employee searches for the original sale by sale date, customer name, phone, or order reference, then selects the exact product lines and quantities to return.

A return record must include:
- Original sale/order reference.
- Customer name and contact snapshot from the original sale.
- Original sale date and actual return date.
- Product line and returned quantity.
- Return reason.
- Physical receipt / inspection status and product condition.
- Refund amount and refund / settlement status where money is due.
- Admin identity and audit timestamp.

Partial returns must be supported. A customer who purchased three different products may return one product or part of a line quantity; the remaining sold quantities and totals must stay correct.

After a return is confirmed:
- The original sales row remains in history and is marked **Partially returned** or **Fully returned**.
- The return appears automatically in the Returns register.
- The same product quantity cannot be returned twice.
- The return must not delete the original sale, order, payment, or audit data.

**Inventory rule:** When the returned item is physically received and inspected as sellable, the system automatically adds it back to sellable stock through a return movement. Damaged / unsellable goods must go to a non-sellable damaged-stock balance, not sellable inventory. This prevents stock inflation for an item that has not actually come back or cannot be resold.

### 2.7 Accounting and cash collection

The Accounting workspace must not be just a payment list. It must distinguish:
- Gross sales.
- Discounts.
- Returns and refunds.
- Net sales.
- Cost of goods sold.
- Gross profit.
- Operating expenses (delivery, packaging, marketing, and other recorded expenses).
- Net profit.
- Supplier purchases.
- Supplier payments and outstanding payables.
- Customer amounts collected and not yet collected.
- Cash-box / cash movement balance.
- Cash-on-delivery orders awaiting collection and confirmed collections.

Do not treat an order total as cash received. COD is collected only when the employee confirms receipt of the money and the system records who collected it, when, and against which order/payment. Purchases, stock value, sales revenue, cash receipts, supplier debt, and profit are different figures and must not be conflated.

All monetary records must carry an explicit currency. The storefront / accounting default currency for Gaza is **not yet confirmed**; do not retain a hard-coded SAR default. Currency conversion, if later needed, must use an explicitly recorded exchange rate and conversion timestamp.

### 2.8 Reports and exports

Provide daily, monthly, and yearly filters and exportable reports for:
- Sales and units sold.
- Purchases and received quantities.
- Stock balances and stock movements.
- Returns and cancellations.
- Supplier statements and outstanding balances.
- COD collection and cash-box movements.
- Product COGS and gross profit.
- Operating expenses and net profit.

CSV / Excel export must preserve dates, currency, quantities, and source references.

## 3. Admin tool audit — verified repository baseline

This snapshot was reviewed against:
- Frontend `main`: `8b8b3fa1f20a5599cccfe40cf2e193d673882ed7`.
- Backend `main`: `bbe2334f3fc647ab49668ccf690b4cf3ed29e9de`.
- Frontend PR #125 head: `8307904433a1e608d1e26b3fbcb8fc418a00c951`.
- Frontend PR #124 head: `0138095e6ccd7b90ef4d15e146ce251caea718a4`.

### 3.1 Existing on Frontend main

| Tool | Verified current behavior | Assessment against Gaza model |
|---|---|---|
| Admin dashboard | Five entry cards: products, orders/shipping, pricing, payments, warehouse execution | Exists; needs a real operations/accounting summary |
| Products | Server-backed product listing and product detail editing | Exists; create flow is in PR #124 |
| Visual product search | Admin route exists | Keep as an internal product-management tool |
| Orders | Server-backed paginated Admin order list, search, status update | Exists; needs monthly sales register and revised stock/order lifecycle |
| Pricing | Server-backed global/category/product markup rules | Exists; must use real purchase-cost model and configured currency |
| Finance | Server-backed payment records, COD collection confirmation, reconciliation | Exists but is a payment workspace, not full accounting |
| Warehouse execution | Existing warehouse route | Built around fulfilment operations; review and adapt to owned-stock operations |
| Shipments | `/admin/shipments` redirects to `/admin/orders` | Not a separate shipment-management workspace on main |
| Reviews | Admin page redirects to `/admin` | No Admin moderation workflow |
| Support | Admin page redirects to `/admin` | No persistent support inbox workflow |

Relevant source files:
- [AdminShell.tsx](https://github.com/aseyam11-png/-ALI-STORE-frontend-NEWWW/blob/main/src/components/layout/AdminShell.tsx)
- [Admin dashboard](https://github.com/aseyam11-png/-ALI-STORE-frontend-NEWWW/blob/main/src/app/%28admin%29/admin/page.tsx)
- [Orders page](https://github.com/aseyam11-png/-ALI-STORE-frontend-NEWWW/blob/main/src/app/%28admin%29/admin/orders/page.tsx)
- [Finance page](https://github.com/aseyam11-png/-ALI-STORE-frontend-NEWWW/blob/main/src/app/%28admin%29/admin/finance/page.tsx)
- [Inventory Backend service](https://github.com/aseyam11-png/ALI-STORE-BACKEND/blob/main/src/main/java/com/store/inventory/service/InventoryService.java)
- [Order Backend service](https://github.com/aseyam11-png/ALI-STORE-BACKEND/blob/main/src/main/java/com/store/order/service/OrderService.java)

### 3.2 Added in Frontend PR #125 — still Draft / not merged

PR #125 adds eight admin workspaces: customers, inventory, categories, brands, coupons, fulfillment reconciliation, customer notifications, and supplier integration overview.

| PR #125 tool | Verified scope | Gap / required adaptation |
|---|---|---|
| Customers | Admin user list, search, enabled/disabled filter, enable/disable action | Backend list currently has no pagination |
| Inventory | Reads quantity, reserved, available, threshold; allows absolute balance update | No purchase receipt flow or stock movement ledger |
| Categories | Create, update, activate/deactivate | Mostly suitable; keep API-backed behavior |
| Brands | Create and update | Mostly suitable; no delete to preserve references |
| Coupons | Create percentage coupons, usage count, activate/deactivate | Expiry uses local wall-clock time without explicit zone |
| Fulfillment | Reconcile supplier acceptance / requeue failed supplier tasks | Do not use as the primary physical-stock sale process |
| Notifications | Send a persisted notification to one enabled customer | No bulk campaigns, scheduling, or notification history UI |
| Suppliers | Reads supplier integration records and invokes manual API inventory sync | Replace/reshape as physical supplier records + manual purchases; remove API sync from the target workflow |

PR #125 explicitly states that Backend lacks a stock movement ledger, purchase receipt / issue history, and an aggregated low-stock alert API. The code confirms the current inventory page uses an absolute quantity update. The supplier UI is an integration overview and calls `POST /api/v1/admin/inventory/sync/{supplierId}`; it is not a manual purchasing and receiving workspace.

PR #125 reference: [PR #125](https://github.com/aseyam11-png/-ALI-STORE-frontend-NEWWW/pull/125).

### 3.3 Product creation PR #124 — still Draft / not merged

PR #124 adds `/admin/products/new` and posts to the Admin-protected product creation API. Its frontend form and request type have been changed to stop hard-coding `SAR`, and labels now refer to the store currency. This is only the frontend-side correction: Backend `ProductService` on `main` still hard-codes `STORE_CURRENCY = "SAR"` and defaults missing currency to SAR. Therefore the currency issue is **not fully fixed**, and PR #124 must remain blocked from merge/Production until the store owner selects a single default currency and Backend configuration, catalog filtering, and the database contract are updated together.

PR #124 reference: [PR #124](https://github.com/aseyam11-png/-ALI-STORE-frontend-NEWWW/pull/124).

### 3.4 Verified Backend constraints

- `Supplier` currently stores external code, name, API base URL, and integration flags; it does not provide the physical supplier contact/address and purchase records required above.
- `InventoryService.updateStock` replaces the current aggregate quantity. The existing reservation table is order-line reservation ownership, not a general stock movement ledger or purchasing receipt history.
- `OrderService.createOrder` currently requires mapped supplier fields (supplier, supplier SKU, supplier cost), creates a PENDING order, reserves inventory, and sets a 30-minute reservation expiry. Moving an order into PROCESSING also validates supplier/payment prerequisites. This is a supplier-fulfilment architecture and conflicts with the target store-owned inventory workflow.
- Existing order statuses are PENDING, PROCESSING, SHIPPED, DELIVERED, and CANCELLED. A product-return workflow and partial-return records are not present in the reviewed order model.
- Admin payments support listing, reconciliation, COD collection confirmation, and refund retry. These are not supplier payables, purchase accounting, COGS, expenses, or a complete cash ledger.

## 4. Findings and remediation priorities

| Severity | Finding | Evidence / trigger | Required remediation |
|---|---|---|---|
| HIGH | Order lifecycle is supplier-fulfilment dependent | `OrderService.createOrder` rejects products without supplier mapping and reserves stock; PROCESSING checks supplier and payment requirements | Refactor for pre-purchased store-owned inventory; make successful sale stock deduction atomic/idempotent and cancellation reversal explicit |
| HIGH | No manual purchasing and receiving ledger | No purchase/receipt package or source records in reviewed Backend tree; inventory UI replaces quantity | Add purchase documents, supplier statement, receiving confirmations, and immutable stock movement records |
| HIGH | No partial product-return workflow | No returns package/controller or return state in current order status enum; payment refund is separate | Add return records, partial quantities, inspection status, restock/damaged disposition, refund accounting |
| HIGH | Currency configuration remains a release blocker | PR #124 frontend no longer sends a hard-coded SAR value, but Backend `ProductService` still defines `STORE_CURRENCY = "SAR"` and uses it as the default and catalog filter | Decide one store-wide Gaza currency, then externalize it as validated Backend configuration and align database, storefront, product creation, orders, and accounting before Production |
| MEDIUM | Supplier UI models integrations, not local procurement | PR #125 supplier page is read-only and offers API inventory sync; Supplier entity lacks contact/address fields | Replace with manual supplier profile and purchasing workspace |
| MEDIUM | PR #125 latest checks are still running | The three files were regenerated with the repository CI Prettier 3 command. A prior run then exposed a brittle text assertion because Prettier wrapped an Arabic sentence across lines; the test now accepts whitespace between the wrapped words. PR #125 lockfile updates minimatch to 11.0.10 and semver to 6.3.2 / 7.8.6, preserving the existing override contract. Its latest head `c293bb12f5f73008c90083d091052fb5396abc95` has Frontend CI, Quality Gates, Advanced Quality, and Security runs in progress. The preceding head passed the contract suite after fixing the wrapped shipment wording, but its Prettier check then identified the changed test file; that assertion was reformatted and the newest head is being rechecked. PR #124 latest head `a85aa7b64e1dc63bfaea4892a7eb6b556b42b65b` passed Frontend CI, Quality Gates, Advanced Quality, and Security Static & Supply Chain. CodeQL is skipped on both PRs | Verify all required checks on the latest PR #125 head; keep both PRs Draft until the Backend currency blocker and Gaza operations architecture are addressed |
| MEDIUM | Latest PR #125 preview not verified | PR description reports team build-rate limit; its last READY preview predates the latest PR head | Obtain Preview for the exact head and verify API flows before merge |
| MEDIUM | Finance module is payment-centric | Finance page aggregates the loaded payment page (up to 100 records) and shows payment/COD/reconciliation values | Build proper sales, COGS, supplier payable, expenses, cash and profit ledgers using server aggregates |
| LOW | Customer list scaling | PR #125 notes Backend user list has no pagination | Add server-side pagination/search before customer volume grows |
| LOW | Reviews and support are placeholders | Existing main routes redirect to the dashboard; PR #125 explicitly says moderation and support inbox are not implemented | Keep out of launch scope unless separately prioritized |

No merge, deployment, database migration, production configuration change, or destructive action was performed during this review.

## 5. Delivery sequence

1. **Procurement and inventory foundation:** supplier profiles, purchases, receiving, stock movement ledger, cost layers, low-stock reporting.
2. **Owned-stock order lifecycle:** remove mandatory supplier fulfilment dependencies from regular product sales; atomic/idempotent sale deduction and cancellation reversal.
3. **Sales register and returns:** monthly sales view, search by sale date/customer, partial returns, returns register, physical inspection and automatic sellable-stock update.
4. **Accounting:** supplier statements, purchase payments, COD collection, net sales, COGS, gross/net profit, expenses, cash-box movement, and exports.
5. **Admin UI alignment:** adapt PR #125 supplier/inventory/fulfillment pages and PR #124 product creation; keep compatible customer/category/brand/coupon/notification features.
6. **Release validation:** migrations on isolated Preview DB, API contract and concurrency tests, admin-only authorization tests, browser workflows, reconciliation tests, and Preview verification. Production remains untouched until separately approved.

## 6. Decisions still required

- Default storefront/accounting currency for Gaza.
- Whether employees must register offline/in-person sales as well as website orders.
- Inventory costing method: FIFO or weighted-average cost.
- Delivery model and delivery fee policy by area.
- Whether local electronic wallets will be supported at launch or in a later phase.

Until decided, implementation must not silently assume these values.

## 7. ECC Challenger review coverage

| Lens | Result | Reason |
|---|---|---|
| Requirements | COVERED | Compared the stated Gaza operating model with current admin workflows |
| Correctness | COVERED | Reviewed order, inventory, payment, and supplier service behavior |
| Architecture | COVERED | Identified supplier-fulfilment versus store-owned inventory mismatch |
| Scope | COVERED | Preserved single-merchant B2C and excluded supplier accounts / marketplace behavior |
| Security | COVERED (scoped) | Checked Admin-protected controller boundaries and current security workflow results; not a penetration test |
| Data integrity / concurrency | COVERED | Reviewed order idempotency, row locking/reservations, and missing movements/returns ledger |
| Resilience / idempotency | COVERED (scoped) | Reviewed checkout idempotency and reservation release; return idempotency remains unimplemented |
| Performance | SKIPPED | No load or scale test was run in this review |
| APIs / dependencies | COVERED | Inspected relevant frontend service contracts and Backend controllers; verified OSV dependency finding |
| Tests | COVERED | Inspected workflow runs and failure logs for PR #125 and workflow results for PR #124 / Backend PRs #81–#82 |
| Compatibility / migrations | COVERED (scoped) | PR #124 and #125 describe no schema migration; full migration rehearsal was not run |
| Operations / deployment | COVERED | Verified PR preview limitation and current required-check status; no deployment performed |
| Abuse | SKIPPED | No separate abuse-case or adversarial penetration exercise was run |
| Maintainability | COVERED (scoped) | Reviewed navigation, page/service boundaries, and the key order/inventory domain classes; not a full repository-wide maintainability audit |

## 8. Review verdict

**Do not merge PR #125 or #124 yet.** PR #125 contains useful admin foundations but its supplier/inventory/fulfillment assumptions must be adapted to manual procurement and store-owned stock. The previous Prettier and shipment-contract issues have been addressed on the PR branch, but the complete latest-head CI results are still pending. PR #124 now passes its recorded frontend quality and security workflows after dependency lockfile repairs; however, Backend still defaults and filters the catalog to SAR, so its currency blocker remains until a single store currency is chosen and made configurable across the system.

This document is the requirements baseline for the next implementation stages. Feature status must be updated only after code, tests, and Preview evidence confirm the behavior.
