import { apiClient } from "@/lib/api/http-client";

export type AdminBrand = {
  id: number;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
};

export type AdminBrandInput = {
  name: string;
  description?: string;
  logoUrl?: string;
};

export async function getAdminBrands(): Promise<AdminBrand[]> {
  return apiClient.requestData<AdminBrand[]>("/api/v1/brands");
}

export async function createAdminBrand(
  input: AdminBrandInput,
): Promise<AdminBrand> {
  return apiClient.requestData<AdminBrand>("/api/v1/brands", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAdminBrand(
  id: number,
  input: AdminBrandInput,
): Promise<AdminBrand> {
  if (!Number.isInteger(id) || id < 1) throw new Error("Invalid brand id");
  return apiClient.requestData<AdminBrand>(`/api/v1/brands/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}
