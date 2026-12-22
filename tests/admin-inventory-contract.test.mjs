import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("admin inventory service uses the protected per-product backend contract", async () => {
  const source = await read(
    "src/features/admin/inventory/services/admin-inventory-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/inventory\/product/);
  assert.match(source, /method:\s*"PUT"/);
  assert.match(source, /lowStockThreshold/);
  assert.match(source, /HttpApiError/);
  assert.match(source, /status === 404/);
  assert.doesNotMatch(source, /mockInventory|fakeStock|MOCK_/);
});

test("admin inventory UI loads the selected product only and preserves reserved stock", async () => {
  const page = await read("src/app/(admin)/admin/inventory/page.tsx");
  assert.match(page, /getAdminProducts/);
  assert.match(page, /getAdminInventory\(product\.id\)/);
  assert.match(page, /updateAdminInventory/);
  assert.match(page, /nextQuantity < inventory\.reservedQuantity/);
  assert.match(page, /window\.confirm/);
  assert.match(page, /selectionRequestId/);
  assert.match(page, /requestId !== selectionRequestId\.current/);
  assert.match(page, /ابحث في هذه الصفحة/);
  assert.match(page, /لا ينشئ سجل حركة وارد/);
  assert.match(page, /أو صادر/);
  assert.match(page, /لا يوجد سجل مخزون لهذا المنتج/);
  assert.doesNotMatch(
    page,
    /Promise\.all\(.*getAdminInventory|setInterval|setTimeout/,
  );
});

test("inventory is reachable from guarded admin navigation and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  assert.ok(shell.includes("/admin/inventory"));
  assert.ok(dashboard.includes("/admin/inventory"));
});
