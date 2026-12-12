import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  clearLastNotificationResponse,
  getLastNotificationResponse,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationPermissionsStatus,
  type NotificationResponse,
} from "expo-notifications";
import { Platform } from "react-native";

export const LOW_STOCK_CHANNEL_ID = "low-stock";

export type NotificationAccess = "granted" | "undetermined" | "blocked";

export type LocalNotification = {
  id: string;
  title: string;
  body: string;
  url?: string;
  channelId?: string;
};

let channelsReady: Promise<boolean> | null = null;

function ensureChannels(): Promise<boolean> {
  if (Platform.OS !== "android") return Promise.resolve(true);
  channelsReady ??= setNotificationChannelAsync(LOW_STOCK_CHANNEL_ID, {
    name: "Low stock alerts",
    description: "Alerts when a product reaches its low stock level or runs out.",
    importance: AndroidImportance.HIGH,
  }).then(
    () => true,
    (error: unknown) => {
      console.warn("[notifications] Could not create channels, using the default channel", error);
      return false;
    },
  );
  return channelsReady;
}

export function configureNotifications(): void {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  void ensureChannels();
}

function toAccess(status: NotificationPermissionsStatus): NotificationAccess {
  if (status.granted || status.ios?.status === IosAuthorizationStatus.PROVISIONAL) return "granted";
  return status.canAskAgain ? "undetermined" : "blocked";
}

export async function getNotificationAccess(): Promise<NotificationAccess> {
  return toAccess(await getPermissionsAsync());
}

export async function requestNotificationAccess(): Promise<NotificationAccess> {
  await ensureChannels();
  const current = await getPermissionsAsync();
  if (toAccess(current) !== "undetermined") return toAccess(current);
  return toAccess(await requestPermissionsAsync());
}

export async function showNotification({ id, title, body, url, channelId }: LocalNotification): Promise<boolean> {
  if ((await requestNotificationAccess()) !== "granted") return false;
  const useChannel = Platform.OS === "android" && channelId !== undefined && (await ensureChannels());
  await scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data: url ? { url } : {} },
    trigger: useChannel ? { channelId } : null,
  });
  return true;
}

function urlOf(response: NotificationResponse | null): string | null {
  const url = response?.notification.request.content.data?.url;
  return typeof url === "string" ? url : null;
}

export function observeNotificationOpens(onOpen: (url: string) => void): () => void {
  const initial = urlOf(getLastNotificationResponse());
  if (initial) {
    clearLastNotificationResponse();
    onOpen(initial);
  }
  const subscription = addNotificationResponseReceivedListener((response) => {
    const url = urlOf(response);
    if (!url) return;
    clearLastNotificationResponse();
    onOpen(url);
  });
  return () => subscription.remove();
}
