export const LOW_STOCK_CHANNEL_ID = "low-stock";

export type NotificationAccess = "granted" | "undetermined" | "blocked";

export type LocalNotification = {
  id: string;
  title: string;
  body: string;
  url?: string;
  channelId?: string;
};

export function configureNotifications(): void {}

export async function getNotificationAccess(): Promise<NotificationAccess> {
  return "blocked";
}

export async function requestNotificationAccess(): Promise<NotificationAccess> {
  return "blocked";
}

export async function showNotification(_notification: LocalNotification): Promise<boolean> {
  return false;
}

export function observeNotificationOpens(_onOpen: (url: string) => void): () => void {
  return () => undefined;
}
