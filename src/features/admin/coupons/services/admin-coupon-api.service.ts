import { apiClient } from "@/lib/api/http-client";

export type AdminCoupon = {
  id: number;
  code: string;
  discountPercentage: number;
  expirationDate: string;
  isActive: boolean;
  usageLimit?: number | null;
  timesUsed: number;
  minimumOrderAmount?: number | null;
};

export type CreateAdminCouponInput = {
  code: string;
  discountPercentage: number;
  expirationDate: string;
  usageLimit?: number;
  minimumOrderAmount?: number;
};

export async function getAdminCoupons(): Promise<AdminCoupon[]> {
  return apiClient.requestData<AdminCoupon[]>("/api/v1/coupons");
}

export async function createAdminCoupon(
  input: CreateAdminCouponInput,
): Promise<AdminCoupon> {
  return apiClient.requestData<AdminCoupon>("/api/v1/coupons", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function toggleAdminCouponStatus(
  id: number,
): Promise<AdminCoupon> {
  if (!Number.isInteger(id) || id < 1) throw new Error("Invalid coupon id");
  return apiClient.requestData<AdminCoupon>(
    `/api/v1/coupons/${id}/toggle-status`,
    {
      method: "PATCH",
    },
  );
}
