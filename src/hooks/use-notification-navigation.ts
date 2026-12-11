import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";

import { observeNotificationOpens } from "@/lib/notifications";

export function useNotificationNavigation(enabled: boolean) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) return;
    return observeNotificationOpens((url) => router.push(url as Href));
  }, [enabled, router]);
}
