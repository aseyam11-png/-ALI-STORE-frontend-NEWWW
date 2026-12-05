import { apiClient } from "@/lib/api/http-client";

export type AdminNotification = {
  id: number;
  userId: number;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export type SendAdminNotificationInput = {
  userId: number;
  title: string;
  message: string;
};

export async function sendAdminNotification(
  input: SendAdminNotificationInput,
): Promise<AdminNotification> {
  if (!Number.isInteger(input.userId) || input.userId < 1) {
    throw new Error("Invalid customer id");
  }
  if (!input.title.trim()) throw new Error("Notification title is required");
  if (!input.message.trim() || input.message.length > 1000) {
    throw new Error("Notification message must contain 1 to 1000 characters");
  }

  return apiClient.requestData<AdminNotification>("/api/v1/notifications", {
    method: "POST",
    body: JSON.stringify({
      userId: input.userId,
      title: input.title.trim(),
      message: input.message.trim(),
    }),
  });
}
