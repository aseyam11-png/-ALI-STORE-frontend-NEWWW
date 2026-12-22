import { apiClient } from "@/lib/api/http-client";

export type AdminCustomer = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  isEnabled: boolean;
  role: "ROLE_ADMIN" | "ROLE_CUSTOMER" | string;
};

export async function getAdminCustomers(): Promise<AdminCustomer[]> {
  return apiClient.requestData<AdminCustomer[]>("/api/v1/admin/users");
}

/**
 * The backend exposes a reversible status toggle. Keep role changes out of
 * this customer workflow: ALI STORE has Customer/Admin actors only.
 */
export async function toggleAdminCustomerStatus(
  id: number,
): Promise<AdminCustomer> {
  if (!Number.isInteger(id) || id < 1) throw new Error("Invalid customer id");
  return apiClient.requestData<AdminCustomer>(
    `/api/v1/admin/users/${id}/toggle-status`,
    { method: "PATCH" },
  );
}
