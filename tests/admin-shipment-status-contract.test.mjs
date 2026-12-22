import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("admin shipment client uses the protected shipment status transition endpoint", async () => {
  const service = await read(
    "src/features/admin/shipments/services/admin-shipment-api.service.ts",
  );
  assert.match(service, /\/api\/v1\/shipments\/\$\{id\}\/status/);
  assert.match(service, /method:\s*"PATCH"/);
  assert.match(service, /encodeURIComponent\(status\)/);
  assert.match(service, /Invalid shipment id/);
});

test("shipment workspace only offers fulfillment transitions that are safe at shipment scope", async () => {
  const page = await read("src/app/(admin)/admin/shipments/page.tsx");
  const start = page.indexOf("const allowed:");
  const end = page.indexOf("};", start);
  assert.ok(start >= 0 && end > start, "shipment transition map exists");
  const transitionMap = page.slice(start, end + 2);
  for (const transition of [
    'PENDING: ["PROCESSING"]',
    'PROCESSING: ["SHIPPED", "IN_TRANSIT"]',
    'SHIPPED: ["IN_TRANSIT", "DELIVERED"]',
    'IN_TRANSIT: ["DELIVERED"]',
    "DELIVERED: []",
    "CANCELLED: []",
  ]) {
    assert.ok(
      transitionMap.includes(transition),
      `missing transition: ${transition}`,
    );
  }
  assert.equal(transitionMap.includes(', "CANCELLED"'), false);
  assert.ok(page.includes("allowed[row.shipment.status]"));
  assert.ok(page.includes("getAdminOrders"));
  assert.ok(page.includes("flatMap"));
});

test("shipment delivery requires confirmation and order cancellation stays on the order workflow", async () => {
  const page = await read("src/app/(admin)/admin/shipments/page.tsx");
  assert.ok(page.includes("window.confirm"));
  assert.ok(page.includes("قد يصبح الطلب كله"));
  assert.ok(page.includes("إلغاء الشحنة غير متاح هنا"));
  assert.ok(page.includes("حجوزات المخزون"));
  assert.ok(page.includes("القسائم"));
  assert.ok(page.includes("الاسترداد"));
  assert.ok(page.includes("getAdminOrders"));
  assert.ok(page.includes("PAGE_SIZE"));
  assert.ok(page.includes("busyId"));
  assert.doesNotMatch(page, /setInterval|setTimeout|automatic.*retry/i);
});

test("shipment workspace does not offer unsupported manual shipment creation", async () => {
  const page = await read("src/app/(admin)/admin/shipments/page.tsx");
  assert.match(page, /لا يدعم Backend إنشاء\s+شحنة يدوياً/);
  assert.doesNotMatch(
    page,
    /createShipment|createAdminShipment|method:\s*"POST"/,
  );
});

test("shipment operations route is linked from both guarded admin navigation surfaces", async () => {
  const shell = await read("src/components/layout/AdminShell.tsx");
  const dashboard = await read("src/app/(admin)/admin/page.tsx");
  assert.match(shell, /\/admin\/shipments/);
  assert.match(dashboard, /\/admin\/shipments/);
});
