import { apiClient } from "@/lib/api/http-client";
import type { BackendOrder } from "@/features/orders/services/order.service";
import {
  getBackendCart,
  mapBackendCartToLocal,
  replaceBackendCart,
  type BackendCart,
} from "@/features/cart/services/cart-api.service";

export type { BackendCart };

export {
  getBackendCart,
  mapBackendCartToLocal,
  replaceBackendCart,
};

export async function createBackendOrder(input: {
  shippingAddress: string;
  couponCode?: string;
  idempotencyKey: string;
}): Promise<BackendOrder> {
  return apiClient.requestData<BackendOrder>(
    "/api/v1/orders",
    {
      method: "POST",
      headers: {
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        shippingAddress:
          input.shippingAddress,
        ...(input.couponCode
          ? { couponCode: input.couponCode }
          : {}),
      }),
    },
  );
}

