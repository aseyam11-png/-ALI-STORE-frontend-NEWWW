import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("supplier integration service only reads the protected paginated admin endpoint", async () => {
  const source = await read(
    "src/features/admin/suppliers/services/admin-supplier-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/admin\/suppliers/);
  assert.match(source, /page=\$\{safePage\}/);
  assert.doesNotMatch(source, /method:\s*"(POST|PUT|PATCH|DELETE)"/);
});

test("supplier integration UI is read-only and does not expose the supplier API URL", async () => {
  const page = await read("src/app/(admin)/admin/suppliers/page.tsx");
  assert.match(page, /getAdminSuppliers/);
  assert.match(page, /fulfillmentEnabled/);
  assert.match(page, /inventorySyncEnabled/);
  assert.match(page, /supplier\.apiBaseUrl\s*\?/);
  assert.match(page, /مزامنة مخزون هذا المورد/);
  assert.match(page, /syncAdminSupplierInventory/);
  assert.doesNotMatch(
    page,
    /apiBaseUrl\}\}|supplier\.apiBaseUrl\}|updateAdminSupplier|createAdminSupplier|deleteAdminSupplier/,
  );
});

test("supplier inventory sync is a guarded manual operation with explicit side-effect confirmation", async () => {
  const service = await read(
    "src/features/admin/inventory/services/admin-inventory-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/suppliers/page.tsx");
  assert.match(service, /\/api\/v1\/admin\/inventory\/sync\//);
  assert.match(service, /method:\s*"POST"/);
  assert.match(service, /SupplierInventorySyncReport/);
  assert.match(page, /supplier\.status === "ACTIVE"/);
  assert.match(page, /supplier\.inventorySyncEnabled/);
  assert.match(page, /window\.confirm/);
  assert.match(page, /تكلفة المورد/);
  assert.match(page, /قد يتحول أي منتج إلى مسودة/);
  assert.match(page, /syncAdminSupplierInventory/);
  assert.match(page, /receivedItems/);
  assert.match(page, /matchedProducts/);
  assert.match(page, /updatedProducts/);
  assert.match(page, /rejectedItems/);
  assert.doesNotMatch(page, /supplier\.apiBaseUrl\}\}/);
});

test("supplier integration overview is reachable from guarded admin navigation and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  assert.ok(shell.includes("/admin/suppliers"));
  assert.ok(dashboard.includes("/admin/suppliers"));
});
