import { useRouter } from "expo-router";
import Receipt from "lucide-react-native/icons/receipt";

import { EmptyState, Screen, Section, StatGrid } from "@/components/ui";
import { SalesList } from "@/features/sales/components/sales-list";
import { useSalesOverview } from "@/features/sales/hooks/use-sales";
import { useAppStore } from "@/stores/app-store";

import { HomeHeader } from "./components/home-header";
import { LowStockAlerts } from "./components/low-stock-alerts";
import { ProfitOverview } from "./components/profit-overview";
import { QuickActions } from "./components/quick-actions";
import { homeStats, lowStockStat } from "./home-data";
import { useLowStock } from "./hooks/use-low-stock";

const RECENT_ON_HOME = 5;

export function HomeScreen() {
  const router = useRouter();
  const lowStock = useLowStock();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const sales = useSalesOverview();
  const base = homeStats(sales.today, currency);
  const stats = lowStock.enabled ? [...base, lowStockStat(lowStock.total)] : base;
  const recent = sales.recent.slice(0, RECENT_ON_HOME);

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
      <Section title="Recent sales" actionLabel="See all" onActionPress={() => router.navigate("/sales")}>
        {recent.length > 0 ? (
          <SalesList sales={recent} currency={currency} />
        ) : (
          <EmptyState
            icon={Receipt}
            title="No sales yet"
            message="Your latest sales will appear here."
            actionLabel="Start a sale"
            onActionPress={() => router.push("/sale/new")}
          />
        )}
      </Section>
    </Screen>
  );
}
