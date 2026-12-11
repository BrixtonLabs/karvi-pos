import type { Business } from "@/domain/business";
import type { ProductWithRelations } from "@/domain/product";
import { LOW_STOCK_CHANNEL_ID, requestNotificationAccess, showNotification } from "@/lib/notifications";

import { lowStockAlertsEnabled, lowStockNotice } from "./low-stock";

export async function notifyLowStock(business: Business | null, product: ProductWithRelations): Promise<boolean> {
  if (!lowStockAlertsEnabled(business)) return false;
  try {
    return await showNotification({
      id: `low-stock-${product.id}`,
      ...lowStockNotice(product),
      url: `/product/${product.id}`,
      channelId: LOW_STOCK_CHANNEL_ID,
    });
  } catch (error) {
    console.warn("[stock] Could not show the low stock notification", error);
    return false;
  }
}

export async function prepareLowStockNotifications(business: Business | null): Promise<void> {
  if (!lowStockAlertsEnabled(business)) return;
  try {
    await requestNotificationAccess();
  } catch (error) {
    console.warn("[stock] Could not ask for notification access", error);
  }
}
