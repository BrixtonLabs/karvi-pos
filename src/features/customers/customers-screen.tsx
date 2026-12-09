import HandCoins from "lucide-react-native/icons/hand-coins";
import UserPlus from "lucide-react-native/icons/user-plus";
import Users from "lucide-react-native/icons/users";

import { EmptyState, IconButton, Screen, ScreenHeader, SearchField, Section, StatGrid } from "@/components/ui";

import { CUSTOMER_STATS } from "./customers-data";

export function CustomersScreen() {
  return (
    <Screen
      header={
        <ScreenHeader
          title="Customers"
          subtitle="Customer details and credit (Udharo)"
          action={<IconButton icon={UserPlus} label="Add customer" filled />}
        />
      }
    >
      <SearchField placeholder="Search by name or phone" />
      <StatGrid items={CUSTOMER_STATS} />
      <Section title="Outstanding balances">
        <EmptyState
          icon={HandCoins}
          title="No dues pending"
          message="Customers who owe you money from credit sales will appear here."
        />
      </Section>
      <Section title="All customers">
        <EmptyState
          icon={Users}
          title="No customers yet"
          message="Save customer details to track their purchases and credit."
          actionLabel="Add customer"
        />
      </Section>
    </Screen>
  );
}
