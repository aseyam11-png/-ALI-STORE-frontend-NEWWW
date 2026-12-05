import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("admin notification service writes only through the protected single-user endpoint", async () => {
  const source = await read(
    "src/features/admin/notifications/services/admin-notification-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/notifications/);
  assert.match(source, /method:\s*"POST"/);
  assert.match(source, /userId/);
  assert.match(source, /message\.length > 1000/);
  assert.doesNotMatch(source, /\/me|bulk|schedule|DELETE/);
});

test("admin notification UI targets enabled customer accounts and confirms before sending", async () => {
  const page = await read("src/app/(admin)/admin/notifications/page.tsx");
  assert.match(page, /getAdminCustomers/);
  assert.match(page, /role === "ROLE_CUSTOMER" && customer\.isEnabled/);
  assert.match(page, /selectedCustomer = customers\.find/);
  assert.match(page, /customerOptions/);
  assert.match(page, /filteredCustomers\.some/);
  assert.match(page, /window\.confirm/);
  assert.match(page, /sendAdminNotification/);
  assert.match(page, /sentNotification\.id/);
  assert.match(page, /لا يوجد endpoint إداري/);
  assert.doesNotMatch(
    page,
    /mockNotifications|fakeNotifications|bulk|schedule|setInterval/,
  );
});

test("admin notification sender is reachable from the guarded admin shell and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  assert.ok(shell.includes("/admin/notifications"));
  assert.ok(dashboard.includes("/admin/notifications"));
});
