/**
 * Notification types
 */

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  timestamp: string;
  isRead: boolean;
  data?: Record<string, unknown>;
}

export interface NotificationsResponse {
  items: Notification[];
  unreadCount: number;
  total: number;
}

export interface NotificationsState {
  items: Notification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
}
