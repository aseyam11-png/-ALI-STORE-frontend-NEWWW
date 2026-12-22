import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("product creation loads brand options from the backend brand API", async () => {
  const service = await read(
    "src/features/admin/products/services/admin-product-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/products/new/page.tsx");

  assert.match(service, /\/api\/v1\/brands/);
  assert.match(service, /getAdminProductBrands/);
  assert.match(page, /getAdminProductBrands/);
  assert.match(page, /العلامة التجارية \(اختياري\)/);
});

test("product creation only offers active suppliers enabled for fulfillment", async () => {
  const service = await read(
    "src/features/admin/products/services/admin-product-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/products/new/page.tsx");

  assert.match(service, /\/api\/v1\/admin\/suppliers\?page=/);
  assert.match(service, /supplier\.status === "ACTIVE"/);
  assert.match(service, /supplier\.fulfillmentEnabled === true/);
  assert.match(page, /getAdminProductSuppliers/);
  assert.match(page, /المورد المرتبط \(اختياري\)/);
  assert.match(page, /supplierSku/);
  assert.match(page, /supplierCost/);
});

test("product creation leaves store currency to backend configuration", async () => {
  const page = await read("src/app/(admin)/admin/products/new/page.tsx");

  assert.doesNotMatch(page, /currency:\s*["\x27]SAR["\x27]/);
  assert.match(page, /سعر البيع \(عملة المتجر\)/);
  assert.match(page, /تكلفة المورد \(عملة المتجر\)/);
  assert.match(page, /DRAFT/);
  assert.match(page, /setSupplierId\(nextSupplierId\)/);
  assert.match(
    page,
    /parsedSupplierId !== undefined && !supplierSku\.trim\(\)/,
  );
  assert.doesNotMatch(page, /mockBrands|fakeSuppliers|MOCK_SUPPLIERS/);
});

test("product creation route remains inside the admin route group", async () => {
  const layout = await read("src/app/(admin)/layout.tsx");
  assert.match(layout, /AdminRouteGuard/);
});

test("product creation writes to the backend endpoint and opens the created admin product", async () => {
  const service = await read(
    "src/features/admin/products/services/admin-product-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/products/new/page.tsx");

  assert.ok(
    service.includes('apiClient.requestData<AdminProduct>("/api/v1/products"'),
  );
  assert.match(service, /method:\s*"POST"/);
  assert.match(service, /JSON\.stringify\(input\)/);
  assert.match(page, /const created = await createAdminProduct/);
  assert.ok(
    page.includes("router.push(`/admin/products/${created.id}` as Route)"),
  );
  assert.doesNotMatch(service, /currency:\s*["\x27]SAR["\x27]/);
});
