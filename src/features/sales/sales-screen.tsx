import { useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import History from "lucide-react-native/icons/rotate-ccw-clock";

import { EmptyState, Screen, ScreenHeader, Section, StatGrid } from "@/components/ui";
import { AmountList } from "@/features/payments/components/amount-list";
import { paymentTotalRows } from "@/features/payments/payment-presentation";
import { useAppStore } from "@/stores/app-store";

import { NewSaleBanner } from "./components/new-sale-banner";
import { SalesList } from "./components/sales-list";
import { useSalesOverview } from "./hooks/use-sales";
import { salesStats } from "./sales-data";

export function SalesScreen() {
  const router = useRouter();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const { today, payments, recent, error } = useSalesOverview();

  const newSale = () => router.push("/sale/new");

  let history;
  if (recent.length > 0) {
    history = <SalesList sales={recent} currency={currency} />;
  } else if (error) {
    history = <EmptyState icon={CircleAlert} title="Couldn't load sales" message={error} />;
  } else {
    history = <EmptyState icon={History} title="No sales yet" message="Completed sales will be listed here." />;
  }

  return (
    <Screen header={<ScreenHeader title="Sales" subtitle="Sell and see what you sold" />}>
      <NewSaleBanner onPress={newSale} />
      <StatGrid items={salesStats(today, currency)} />
      <Section title="Today by payment" actionLabel="Balances" onActionPress={() => router.push("/balances")}>
        <AmountList rows={paymentTotalRows(payments, currency)} />
      </Section>
      <Section title="Recent sales" actionLabel={recent.length > 0 ? "See all" : undefined} onActionPress={() => router.push("/sale/history")}>
        {history}
      </Section>
    </Screen>
  );
}
