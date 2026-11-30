import { apiClient, Page } from "@/lib/api-client";

export interface NotificationOut {
  id: string;
  type: string;
  title: string;
  body: string;
  severity: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export const notificationsApi = {
  list: (limit = 25, offset = 0, unreadOnly = false) =>
    apiClient.get<Page<NotificationOut>>(
      `/notifications?limit=${limit}&offset=${offset}&unread_only=${unreadOnly}`
    ),
  unreadCount: () => apiClient.get<{ unread: number }>("/notifications/unread-count"),
  readAll: () => apiClient.post<{ unread: number }>("/notifications/read-all"),
  markRead: (id: string) => apiClient.post<NotificationOut>(`/notifications/${encodeURIComponent(id)}/read`),
};
