import { apiClient } from "@/lib/api/http-client";

export type AdminSupplier = {
  id: number;
  externalCode: string;
  name: string;
  apiBaseUrl?: string | null;
  status: "ACTIVE" | "INACTIVE";
  fulfillmentEnabled: boolean;
  inventorySyncEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminSupplierPage = {
  content: AdminSupplier[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  isLast: boolean;
};

export async function getAdminSuppliers(
  page = 0,
  size = 50,
): Promise<AdminSupplierPage> {
  const safePage = Math.max(0, Math.floor(page));
  const safeSize = Math.min(100, Math.max(1, Math.floor(size)));
  return apiClient.requestData<AdminSupplierPage>(
    `/api/v1/admin/suppliers?page=${safePage}&size=${safeSize}`,
  );
}
