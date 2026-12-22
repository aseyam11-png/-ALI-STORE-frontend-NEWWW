import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("supplier integration service reads only the protected paginated admin endpoint", async () => {
  const source = await read(
    "src/features/admin/suppliers/services/admin-supplier-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/admin\/suppliers/);
  assert.match(source, /page=\$\{safePage\}/);
  assert.doesNotMatch(source, /method:\s*"(POST|PUT|PATCH|DELETE)"/);
});

test("supplier integration overview does not expose supplier URLs or mutation controls", async () => {
  const page = await read("src/app/(admin)/admin/suppliers/page.tsx");
  assert.match(page, /getAdminSuppliers/);
  assert.match(page, /fulfillmentEnabled/);
  assert.match(page, /inventorySyncEnabled/);
  assert.match(page, /supplier\.apiBaseUrl\s*\?/);
  assert.match(page, /المزامنة اليدوية موقوفة مؤقتاً/);
  assert.match(page, /لا تعدّل هذه الشاشة عنوان API/);
  assert.doesNotMatch(
    page,
    /apiBaseUrl\}\}|supplier\.apiBaseUrl\}|updateAdminSupplier|createAdminSupplier|deleteAdminSupplier/,
  );
});

test("manual inventory sync stays disabled until SSRF controls and outbound allowlisting are verified", async () => {
  const service = await read(
    "src/features/admin/inventory/services/admin-inventory-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/suppliers/page.tsx");
  assert.match(service, /\/api\/v1\/admin\/inventory\/sync\//);
  assert.match(service, /method:\s*"POST"/);
  assert.match(page, /SUPPLIER_INVENTORY_ALLOWED_HOSTS/);
  assert.match(page, /حماية SSRF/);
  assert.match(page, /ضوابط الشبكة/);
  assert.doesNotMatch(
    page,
    /syncAdminSupplierInventory|runInventorySync|مزامنة مخزون هذا المورد/,
  );
  assert.doesNotMatch(page, /window\.confirm/);
});

test("supplier integration overview is reachable from guarded admin navigation and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  assert.ok(shell.includes("/admin/suppliers"));
  assert.ok(dashboard.includes("/admin/suppliers"));
});
