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
