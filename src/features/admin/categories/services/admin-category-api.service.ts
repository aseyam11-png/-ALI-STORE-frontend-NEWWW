import { apiClient } from "@/lib/api/http-client";

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  active: boolean;
  parentId?: number | null;
  parentName?: string | null;
};

export type CreateAdminCategoryInput = {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  parentId?: number;
};

export type UpdateAdminCategoryInput = {
  name?: string;
  description?: string;
  imageUrl?: string;
};

export async function getAdminCategories(): Promise<AdminCategory[]> {
  return apiClient.requestData<AdminCategory[]>("/api/v1/categories");
}

export async function createAdminCategory(
  input: CreateAdminCategoryInput,
): Promise<AdminCategory> {
  return apiClient.requestData<AdminCategory>("/api/v1/categories", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAdminCategory(
  id: number,
  input: UpdateAdminCategoryInput,
): Promise<AdminCategory> {
  if (!Number.isInteger(id) || id < 1) throw new Error("Invalid category id");
  return apiClient.requestData<AdminCategory>(`/api/v1/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function setAdminCategoryActive(
  id: number,
  active: boolean,
): Promise<AdminCategory> {
  if (!Number.isInteger(id) || id < 1) throw new Error("Invalid category id");
  return apiClient.requestData<AdminCategory>(
    `/api/v1/categories/${id}/status?active=${String(active)}`,
    { method: "PATCH" },
  );
}
