import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("admin coupon service uses the real coupon endpoints and supported mutations", async () => {
  const source = await read(
    "src/features/admin/coupons/services/admin-coupon-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/coupons/);
  assert.match(source, /toggle-status/);
  assert.match(source, /method:\s*"POST"/);
  assert.match(source, /method:\s*"PATCH"/);
  assert.doesNotMatch(source, /\/api\/v1\/admin\/coupons/);
});

test("admin coupon screen is backed by backend data and sends the LocalDateTime contract", async () => {
  const source = await read("src/app/(admin)/admin/coupons/page.tsx");
  assert.match(source, /getAdminCoupons/);
  assert.match(source, /createAdminCoupon/);
  assert.match(source, /toggleAdminCouponStatus/);
  assert.match(source, /expirationDate:\s*localDateTime/);
  assert.match(source, /discountPercentage/);
  assert.match(source, /usageLimit/);
  assert.match(source, /minimumOrderAmount/);
  assert.doesNotMatch(source, /mockCoupons|MOCK_COUPONS|fakeCoupons/);
  assert.doesNotMatch(source, /deleteAdminCoupon/);
});

test("fulfillment service requires the backend's exact manual confirmation token", async () => {
  const source = await read(
    "src/features/admin/fulfillment/services/admin-fulfillment-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/admin\/fulfillment\/tasks\/attention/);
  assert.match(source, /\/requeue/);
  assert.match(source, /SUPPLIER_CONFIRMED_NOT_ACCEPTED/);
  assert.match(source, /method:\s*"POST"/);
});

test("fulfillment UI requires explicit human confirmation before requeueing external work", async () => {
  const source = await read("src/app/(admin)/admin/fulfillment/page.tsx");
  assert.match(source, /window\.confirm/);
  assert.match(source, /requeueFulfillmentTaskAfterSupplierConfirmation/);
  assert.match(source, /lastError/);
  const service = await read(
    "src/features/admin/fulfillment/services/admin-fulfillment-api.service.ts",
  );
  assert.match(service, /RECONCILIATION_REQUIRED/);
  assert.doesNotMatch(source, /setInterval|setTimeout|automatic.*retry/i);
});

test("fulfillment service records supplier acceptance with the backend request contract", async () => {
  const service = await read(
    "src/features/admin/fulfillment/services/admin-fulfillment-api.service.ts",
  );
  assert.match(service, /\/supplier-accepted/);
  assert.match(service, /method:\s*"POST"/);
  assert.match(service, /supplierOrderId/);
  assert.match(service, /carrier/);
  assert.match(service, /trackingNumber/);
  assert.match(service, /length > 255/);
  assert.match(service, /length > 100/);
});

test("fulfillment UI separates accepted and not-accepted reconciliation paths", async () => {
  const page = await read("src/app/(admin)/admin/fulfillment/page.tsx");
  assert.match(page, /confirmSupplierAcceptedFulfillmentTask/);
  assert.match(page, /تسجيل قبول المورد/);
  assert.match(page, /رقم طلب المورد/);
  assert.match(page, /رقم التتبع/);
  assert.match(page, /window\.confirm/);
  assert.match(page, /إذا كان الطلب المحلي ما يزال قيد المعالجة/);
  assert.match(page, /بحاجة إلى مصالحة/);
  assert.match(page, /إعادة المحاولة بعد تأكيد عدم القبول/);
  assert.doesNotMatch(page, /automatic.*retry|setInterval|setTimeout/i);
});

test("coupon and fulfillment modules are reachable from the guarded admin shell and dashboard", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  for (const path of ["/admin/coupons", "/admin/fulfillment"]) {
    assert.ok(shell.includes(path), `missing navigation link: ${path}`);
    assert.ok(dashboard.includes(path), `missing dashboard entry: ${path}`);
  }
});
