import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(path, "utf8");
}

test("checkout saves a pending order before handoff and shows a WhatsApp retry link", async () => {
  const source = await read("src/app/(shop)/shop/checkout/page.tsx");

  const orderIndex = source.indexOf("const order = await createBackendOrder");
  const linkIndex = source.indexOf("buildWhatsAppUrl(whatsappPhone, message)");
  const openIndex = source.indexOf(
    "whatsappWindow.location.href = whatsappUrl",
  );
  assert.ok(orderIndex >= 0);
  assert.ok(linkIndex > orderIndex);
  assert.ok(openIndex > linkIndex);
  assert.match(source, /idempotencyKeyRef\.current/);
  assert.match(source, /setWhatsAppHref\(whatsappUrl\)/);
  assert.match(source, /setSuccessOrderId\(String\(order\.id\)\)/);
  assert.match(source, /إرسال تفاصيل الطلب عبر WhatsApp/);
  assert.doesNotMatch(
    source,
    /processBackendPayment|CREDIT_CARD|PAYPAL|paymentRecoveryOrderId/,
  );
});

test("order confirmation makes WhatsApp confirmation explicit and does not offer electronic payment", async () => {
  const source = await read(
    "src/app/(buyer)/buyer/orders/[id]/confirmation/page.tsx",
  );

  assert.match(source, /بانتظار تأكيد الطلب عبر WhatsApp/);
  assert.match(source, /لن يبدأ التجهيز قبل التأكيد/);
  assert.match(source, /(?:الدفع عند الاستلام|طريقة الدفع: عند الاستلام)/);
  assert.doesNotMatch(
    source,
    /processBackendPayment|CreditCard|بطاقة ائتمان|PayPal/,
  );
});
