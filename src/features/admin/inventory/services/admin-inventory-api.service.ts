import { apiClient, HttpApiError } from "@/lib/api/http-client";

export type AdminInventory = {
  id: number;
  productId: number;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  availability: "IN_STOCK" | "OUT_OF_STOCK" | "UNKNOWN";
  source: "MANUAL" | "SUPPLIER_SYNC" | null;
  lastSyncedAt: string | null;
  supplierReportedQuantity: number | null;
  inventoryDiscrepancy: boolean;
};

export type UpdateAdminInventoryInput = {
  quantity: number;
  lowStockThreshold?: number;
};

export async function getAdminInventory(
  productId: number,
): Promise<AdminInventory> {
  if (!Number.isInteger(productId) || productId < 1)
    throw new Error("Invalid product id");
  return apiClient.requestData<AdminInventory>(
    `/api/v1/inventory/product/${productId}`,
  );
}

export async function updateAdminInventory(
  productId: number,
  input: UpdateAdminInventoryInput,
): Promise<AdminInventory> {
  if (!Number.isInteger(productId) || productId < 1)
    throw new Error("Invalid product id");
  if (!Number.isInteger(input.quantity) || input.quantity < 0) {
    throw new Error("Quantity must be a non-negative integer");
  }
  if (
    input.lowStockThreshold !== undefined &&
    (!Number.isInteger(input.lowStockThreshold) || input.lowStockThreshold < 0)
  ) {
    throw new Error("Low-stock threshold must be a non-negative integer");
  }

  return apiClient.requestData<AdminInventory>(
    `/api/v1/inventory/product/${productId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}

export function isMissingAdminInventory(error: unknown): boolean {
  return error instanceof HttpApiError && error.status === 404;
}


export type SupplierInventorySyncReport = {
  supplierId: number;
  supplierCode: string;
  receivedItems: number;
  matchedProducts: number;
  updatedProducts: number;
  rejectedItems: number;
  syncedAt: string;
  errors: string[];
};

export async function syncAdminSupplierInventory(
  supplierId: number,
): Promise<SupplierInventorySyncReport> {
  if (!Number.isInteger(supplierId) || supplierId < 1) {
    throw new Error("Invalid supplier id");
  }

  return apiClient.requestData<SupplierInventorySyncReport>(
    `/api/v1/admin/inventory/sync/${supplierId}`,
    { method: "POST" },
  );
}
