import History from "lucide-react-native/icons/rotate-ccw-clock";
import Plus from "lucide-react-native/icons/plus";
import Undo2 from "lucide-react-native/icons/undo-2";
import { useState } from "react";

import { ChipGroup, EmptyState, IconButton, Screen, ScreenHeader, Section, StatGrid } from "@/components/ui";

import { NewSaleBanner } from "./components/new-sale-banner";
import { SALES_FILTERS, SALES_STATS, type SalesFilter } from "./sales-data";

export function SalesScreen() {
  const [filter, setFilter] = useState<SalesFilter>("All");

  return (
    <Screen
      header={
        <ScreenHeader
          title="Sales"
          subtitle="Sell, track and manage returns"
          action={<IconButton icon={Plus} label="New sale" filled />}
        />
      }
    >
      <NewSaleBanner />
      <StatGrid items={SALES_STATS} />
      <Section title="Sales history">
        <ChipGroup options={SALES_FILTERS} selected={filter} onSelect={setFilter} />
        <EmptyState
          icon={History}
          title="No sales yet"
          message="Completed sales will be listed here with their payment status."
        />
      </Section>
      <Section title="Returns">
        <EmptyState icon={Undo2} title="No returns" message="Returned items and refunds will show up here." />
      </Section>
    </Screen>
  );
}
