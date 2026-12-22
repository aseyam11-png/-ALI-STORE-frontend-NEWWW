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
  const transitionMap = page.match(/const allowed:[\\s\\S]*?\\n};/)?.[0] ?? "";
  assert.match(transitionMap, /PENDING:\\s*\\["PROCESSING"\\]/);
  assert.match(transitionMap, /PROCESSING:\\s*\\["SHIPPED",\\s*"IN_TRANSIT"\\]/);
  assert.match(transitionMap, /SHIPPED:\\s*\\["IN_TRANSIT",\\s*"DELIVERED"\\]/);
  assert.match(transitionMap, /IN_TRANSIT:\\s*\\["DELIVERED"\\]/);
  assert.match(transitionMap, /DELIVERED:\\s*\\[\\]/);
  assert.match(transitionMap, /CANCELLED:\\s*\\[\\]/);
  assert.doesNotMatch(transitionMap, /,\\s*"CANCELLED"/);
  assert.match(page, /allowed\\[row\\.shipment\\.status\\]/);
  assert.match(page, /getAdminOrders/);
  assert.match(page, /flatMap/);
});

test("shipment delivery requires confirmation and order cancellation stays on the order workflow", async () => {
  const page = await read("src/app/(admin)/admin/shipments/page.tsx");
  assert.match(page, /window\\.confirm/);
  assert.match(page, /قد يصبح الطلب كله/);
  assert.match(page, /إلغاء الشحنة غير متاح هنا/);
  assert.match(page, /حجوزات المخزون/);
  assert.match(page, /القسائم/);
  assert.match(page, /الاسترداد/);
  assert.match(page, /getAdminOrders/);
  assert.match(page, /PAGE_SIZE/);
  assert.match(page, /busyId/);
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
