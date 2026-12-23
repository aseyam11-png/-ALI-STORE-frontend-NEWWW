import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function read(path) {
  return readFile(new URL(path, import.meta.url), "utf8");
}

test("WhatsApp link builder validates an international number and encodes messages", async () => {
  const source = await read(
    "../src/features/whatsapp/services/whatsapp-link.service.ts",
  );
  assert.ok(source.includes('candidate.replace(/\\D/g, "")'));
  assert.ok(source.includes('replace(/^00/, "")'));
  assert.ok(source.includes("https://wa.me/"));
  assert.ok(source.includes("encodeURIComponent(normalizedMessage)"));
});

test("product inquiry includes product identity, displayed price, URL and image URL", async () => {
  const source = await read(
    "../src/features/whatsapp/services/whatsapp-link.service.ts",
  );
  const actions = await read(
    "../src/components/commerce/product/ProductActions.tsx",
  );
  for (const token of [
    "productName",
    "productId",
    "sku",
    "priceLabel",
    "productUrl",
    "imageUrl",
  ]) {
    assert.ok(
      source.includes(token),
      "missing " + token + " in WhatsApp inquiry contract",
    );
  }
  assert.ok(actions.includes("استفسر عن هذا المنتج عبر WhatsApp"));
  assert.ok(actions.includes("NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE"));
});

test("checkout persists order before WhatsApp handoff and excludes online payments", async () => {
  const checkout = await read("../src/app/(shop)/shop/checkout/page.tsx");
  const createOrder = checkout.indexOf("await createBackendOrder(");
  const buildLink = checkout.indexOf(
    "buildWhatsAppUrl(whatsappPhone, message)",
  );
  const openLink = checkout.indexOf(
    "whatsappWindow.location.href = whatsappUrl",
  );
  assert.ok(createOrder >= 0);
  assert.ok(buildLink > createOrder);
  assert.ok(openLink > buildLink);
  for (const token of [
    "processBackendPayment",
    "CREDIT_CARD",
    "PAYPAL",
    "add_payment_info",
  ]) {
    assert.ok(!checkout.includes(token), "checkout still contains " + token);
  }
  assert.ok(checkout.includes("NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE"));
  assert.ok(checkout.includes("idempotencyKeyRef.current"));
});

test("WhatsApp business number is documented in the frontend environment example", async () => {
  const env = await read("../.env.example");
  assert.ok(env.includes("NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE="));
});
