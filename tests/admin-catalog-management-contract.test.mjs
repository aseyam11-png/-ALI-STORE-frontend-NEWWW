import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("brand management uses existing backend list/create/update contracts without destructive delete", async () => {
  const service = await read(
    "src/features/admin/brands/services/admin-brand-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/brands/page.tsx");
  assert.match(service, /\/api\/v1\/brands/);
  assert.match(service, /method:\s*"POST"/);
  assert.match(service, /method:\s*"PUT"/);
  assert.doesNotMatch(service, /method:\s*"DELETE"/);
  assert.match(page, /getAdminBrands/);
  assert.match(page, /createAdminBrand/);
  assert.match(page, /updateAdminBrand/);
  assert.doesNotMatch(page, /mockBrands|fakeBrands|deleteAdminBrand/);
});

test("category management uses backend create/partial-update/status contracts", async () => {
  const service = await read(
    "src/features/admin/categories/services/admin-category-api.service.ts",
  );
  const page = await read("src/app/(admin)/admin/categories/page.tsx");
  assert.match(service, /\/api\/v1\/categories/);
  assert.match(service, /method:\s*"POST"/);
  assert.match(service, /method:\s*"PATCH"/);
  assert.match(service, /\/status\?active=/);
  assert.match(page, /getAdminCategories/);
  assert.match(page, /createAdminCategory/);
  assert.match(page, /updateAdminCategory/);
  assert.match(page, /setAdminCategoryActive/);
  assert.match(page, /countDescendants/);
  assert.match(page, /window\.confirm/);
  assert.doesNotMatch(
    page,
    /mockCategories|fakeCategories|deleteAdminCategory/,
  );
});

test("category and brand modules are reachable from admin navigation and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  for (const path of ["/admin/categories", "/admin/brands"]) {
    assert.ok(shell.includes(path), `missing navigation link: ${path}`);
    assert.ok(dashboard.includes(path), `missing dashboard entry: ${path}`);
  }
});
