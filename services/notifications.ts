import {
  apiCreateNotification,
  apiListNotifications,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  AppNotification,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

export async function listNotifications(): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
  const token = await getStoredToken();
  return apiListNotifications(token);
}

export async function markNotificationRead(notificationId: number): Promise<void> {
  const token = await getStoredToken();
  await apiMarkNotificationRead(token, notificationId);
}

export async function markAllNotificationsRead(): Promise<void> {
  const token = await getStoredToken();
  await apiMarkAllNotificationsRead(token);
}

/** Admin-only: sends an announcement to one client (by email) or, if omitted, every client. */
export async function createNotification(title: string, body?: string, targetEmail?: string): Promise<void> {
  const token = await getStoredToken();
  await apiCreateNotification(token, title, body, targetEmail);
}
