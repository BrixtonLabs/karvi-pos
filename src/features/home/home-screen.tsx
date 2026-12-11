import { useRouter } from "expo-router";
import Receipt from "lucide-react-native/icons/receipt";

import { EmptyState, Screen, Section, StatGrid } from "@/components/ui";

import { HomeHeader } from "./components/home-header";
import { LowStockAlerts } from "./components/low-stock-alerts";
import { ProfitOverview } from "./components/profit-overview";
import { QuickActions } from "./components/quick-actions";
import { HOME_STATS, lowStockStat } from "./home-data";
import { useLowStock } from "./hooks/use-low-stock";

export function HomeScreen() {
  const router = useRouter();
  const lowStock = useLowStock();
  const stats = lowStock.enabled ? [...HOME_STATS, lowStockStat(lowStock.total)] : HOME_STATS;

  return (
    <Screen header={<HomeHeader />}>
      <StatGrid items={stats} />
      <Section title="Quick actions">
        <QuickActions />
      </Section>
      <Section title="Profit overview">
        <ProfitOverview />
      </Section>
      {lowStock.enabled && <LowStockAlerts products={lowStock.products} total={lowStock.total} error={lowStock.error} />}
      <Section title="Recent transactions" actionLabel="See all" onActionPress={() => router.navigate("/sales")}>
        <EmptyState
          icon={Receipt}
          title="No transactions yet"
          message="Your latest sales and payments will appear here."
          actionLabel="Start a sale"
          onActionPress={() => router.navigate("/sales")}
        />
      </Section>
    </Screen>
  );
}
