import { apiClient } from "@/lib/api/http-client";

export type AdminFulfillmentAttentionTask = {
  taskId: number;
  status: "FAILED" | "RECONCILIATION_REQUIRED";
  attempts: number;
  orderId: number;
  shipmentId: number;
  supplierCode: string;
  lastError?: string | null;
  updatedAt: string;
};

export async function getFulfillmentTasksNeedingAttention(): Promise<
  AdminFulfillmentAttentionTask[]
> {
  return apiClient.requestData<AdminFulfillmentAttentionTask[]>(
    "/api/v1/admin/fulfillment/tasks/attention",
  );
}

export async function requeueFulfillmentTaskAfterSupplierConfirmation(
  taskId: number,
  operatorNote?: string,
): Promise<void> {
  if (!Number.isInteger(taskId) || taskId < 1)
    throw new Error("Invalid fulfillment task id");
  await apiClient.requestData<void>(
    `/api/v1/admin/fulfillment/tasks/${taskId}/requeue`,
    {
      method: "POST",
      body: JSON.stringify({
        confirmation: "SUPPLIER_CONFIRMED_NOT_ACCEPTED",
        ...(operatorNote?.trim() ? { operatorNote: operatorNote.trim() } : {}),
      }),
    },
  );
}

export type ConfirmSupplierAcceptedInput = {
  supplierOrderId: string;
  carrier?: string;
  trackingNumber?: string;
};

export async function confirmSupplierAcceptedFulfillmentTask(
  taskId: number,
  input: ConfirmSupplierAcceptedInput,
): Promise<void> {
  if (!Number.isInteger(taskId) || taskId < 1) {
    throw new Error("Invalid fulfillment task id");
  }

  const supplierOrderId = input.supplierOrderId.trim();
  const carrier = input.carrier?.trim() ?? "";
  const trackingNumber = input.trackingNumber?.trim() ?? "";

  if (!supplierOrderId || supplierOrderId.length > 255) {
    throw new Error(
      "Supplier order id is required and must not exceed 255 characters",
    );
  }
  if (carrier.length > 100 || trackingNumber.length > 100) {
    throw new Error(
      "Carrier and tracking number must not exceed 100 characters",
    );
  }

  await apiClient.requestData<void>(
    `/api/v1/admin/fulfillment/tasks/${taskId}/supplier-accepted`,
    {
      method: "POST",
      body: JSON.stringify({
        supplierOrderId,
        ...(carrier ? { carrier } : {}),
        ...(trackingNumber ? { trackingNumber } : {}),
      }),
    },
  );
}
