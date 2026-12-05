import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("admin shipment client updates only a persisted shipment status", async () => {
  const source = await read(
    "src/features/admin/shipments/services/admin-shipment-api.service.ts",
  );
  assert.match(source, /\/api\/v1\/shipments\/\$\{id\}\/status/);
  assert.match(source, /method:\s*"PATCH"/);
  assert.match(source, /encodeURIComponent\(status\)/);
  assert.match(source, /Invalid shipment id/);
});

test("admin order workspace mirrors backend shipment transition state machine", async () => {
  const page = await read("src/app/(admin)/admin/orders/page.tsx");
  assert.match(page, /PENDING:\s*\["PROCESSING",\s*"CANCELLED"\]/);
  assert.match(page, /PROCESSING:\s*\["SHIPPED",\s*"IN_TRANSIT",\s*"CANCELLED"\]/);
  assert.match(page, /SHIPPED:\s*\["IN_TRANSIT",\s*"DELIVERED",\s*"CANCELLED"\]/);
  assert.match(page, /IN_TRANSIT:\s*\["DELIVERED",\s*"CANCELLED"\]/);
  assert.match(page, /DELIVERED:\s*\[\]/);
  assert.match(page, /CANCELLED:\s*\[\]/);
  assert.match(page, /shipmentStatusOptions\[shipment\.status\]/);
  assert.match(page, /updateAdminShipmentStatus/);
});

test("shipment cancellation and delivery require confirmation and refresh order aggregates", async () => {
  const page = await read("src/app/(admin)/admin/orders/page.tsx");
  assert.match(page, /window\.confirm/);
  assert.match(page, /إلغاء الشحنة انتقال نهائي/);
  assert.match(page, /قد يجعل الطلب كله/);
  assert.match(page, /await refresh\(\)/);
  assert.match(page, /updatingShipmentId/);
  assert.match(page, /disabled=\{[\s\S]*updatingShipmentId/);
});
