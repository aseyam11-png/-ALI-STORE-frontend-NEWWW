import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("admin customer service uses the protected backend user endpoints", async () => {
  const source = await read(
    "src/features/admin/customers/services/admin-customer-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/admin\/users/);
  assert.match(source, /toggle-status/);
  assert.match(source, /method:\s*"PATCH"/);
});

test("admin customer screen renders live customer data and excludes role mutation", async () => {
  const source = await read("src/app/(admin)/admin/customers/page.tsx");
  assert.match(source, /getAdminCustomers/);
  assert.match(source, /toggleAdminCustomerStatus/);
  assert.match(source, /ROLE_CUSTOMER/);
  assert.doesNotMatch(source, /updateUserRole|ROLE_ADMIN.*setRole|setRole\(/);
  assert.doesNotMatch(source, /MOCK_|mockCustomers|fakeCustomers/);
});

test("customer management is reachable from the guarded admin shell and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  assert.match(shell, /\/admin\/customers/);
  assert.match(dashboard, /\/admin\/customers/);
});
