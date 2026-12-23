import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("customer order confirmation does not expose online payment retries", async () => {
  const confirmation = await readFile(
    "src/app/(buyer)/buyer/orders/[id]/confirmation/page.tsx",
    "utf8",
  );
  const checkoutApi = await readFile(
    "src/features/commerce/services/checkout-api.service.ts",
    "utf8",
  );

  assert.doesNotMatch(
    confirmation,
    /processBackendPayment|retryPayment|إعادة محاولة الدفع/,
  );
  assert.doesNotMatch(checkoutApi, /processBackendPayment|CREDIT_CARD|PAYPAL/);
  assert.match(confirmation, /طريقة الدفع: عند الاستلام/);
});
