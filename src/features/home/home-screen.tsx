import { useRouter } from "expo-router";
import Receipt from "lucide-react-native/icons/receipt";
import TriangleAlert from "lucide-react-native/icons/triangle-exclamation-point";

import { EmptyState, Screen, Section, StatGrid } from "@/components/ui";

import { HomeHeader } from "./components/home-header";
import { ProfitOverview } from "./components/profit-overview";
import { QuickActions } from "./components/quick-actions";
import { HOME_STATS } from "./home-data";

export function HomeScreen() {
  const router = useRouter();

  return (
    <Screen header={<HomeHeader />}>
      <StatGrid items={HOME_STATS} />
      <Section title="Quick actions">
        <QuickActions />
      </Section>
      <Section title="Profit overview">
        <ProfitOverview />
      </Section>
      <Section title="Low-stock alerts" actionLabel="View stock" onActionPress={() => router.navigate("/products")}>
        <EmptyState
          icon={TriangleAlert}
          title="All stocked up"
          message="Products running low on stock will show up here."
        />
      </Section>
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
