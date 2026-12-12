import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import MessageSquareText from "lucide-react-native/icons/message-square-text";
import Pencil from "lucide-react-native/icons/pencil";
import Phone from "lucide-react-native/icons/phone";
import ReceiptText from "lucide-react-native/icons/receipt-text";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import { useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, EmptyState, IconButton, StatGrid } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { formatPhone, type CustomerWithStats } from "@/domain/customer";
import { formatDateTime } from "@/features/products/utils/product-formatters";
import { SalesList } from "@/features/sales/components/sales-list";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { formatMoney } from "@/lib/money";
import { useAppStore } from "@/stores/app-store";
import { useCartStore } from "@/stores/cart-store";
import { useCustomerStore } from "@/stores/customer-store";

import { CustomerAvatar } from "../components/customer-row";
import { useCustomer, useCustomerSales } from "../hooks/use-customers";

export function CustomerDetailsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customer, loading, notFound, error, reload } = useCustomer(id);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/customers"));

  if (customer) return <CustomerDetails customer={customer} onBack={goBack} />;

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          title={notFound ? "Customer not found" : "Couldn't load customer"}
          message={notFound ? "It may belong to another business." : (error ?? "Please try again.")}
          actionLabel={notFound ? "Go back" : "Try again"}
          onActionPress={notFound ? goBack : reload}
        />
      )}
    </View>
  );
}

function CustomerDetails({ customer, onBack }: { customer: CustomerWithStats; onBack: () => void }) {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const currency = useAppStore((state) => state.activeBusiness?.currency ?? "NPR");
  const setArchived = useCustomerStore((state) => state.setArchived);
  const setCartCustomer = useCartStore((state) => state.setCustomer);
  const { sales, error, loading, loadingMore, hasMore, loadMore } = useCustomerSales(customer.id);
  const [busy, setBusy] = useState(false);
  const phone = formatPhone(customer.phone);

  const open = async (url: string, what: string) => {
    try {
      await Linking.openURL(url);
    } catch (openError) {
      console.warn(`[customers] Couldn't open ${what}`, openError);
      Alert.alert(`Couldn't open ${what}`, `Your phone has no app for this. The number is ${phone}.`);
    }
  };

  const sellTo = () => {
    setCartCustomer({ id: customer.id, name: customer.name, phone: customer.phone });
    router.push("/sale/new");
  };

  const runArchive = async (archived: boolean) => {
    setBusy(true);
    try {
      await setArchived(customer.id, archived);
    } catch (archiveError) {
      Alert.alert(archived ? "Couldn't archive customer" : "Couldn't restore customer", archiveError instanceof Error ? archiveError.message : String(archiveError));
    } finally {
      setBusy(false);
    }
  };

  const toggleArchived = () => {
    if (!customer.isActive) return void runArchive(false);
    Alert.alert(`Archive ${customer.name}?`, "They won't be offered for new sales. Their past sales stay. You can restore them any time.", [
      { text: "Cancel", style: "cancel" },
      { text: "Archive", style: "destructive", onPress: () => void runArchive(true) },
    ]);
  };

  let history;
  if (sales.length > 0) {
    history = (
      <>
        <SalesList sales={sales} currency={currency} />
        {hasMore && <Button label="Show more sales" variant="soft" loading={loadingMore} onPress={loadMore} />}
      </>
    );
  } else if (loading) {
    history = <LoadingSpinner color={colors.primary} />;
  } else if (error) {
    history = <EmptyState icon={CircleAlert} title="Couldn't load sales" message={error} />;
  } else {
    history = <EmptyState icon={ReceiptText} title="No sales yet" message={`Sales you make to ${customer.name} will be listed here.`} />;
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={ChevronLeft} label="Go back" onPress={onBack} />
        <AppText variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          Customer
        </AppText>
        <IconButton icon={Pencil} label={`Edit ${customer.name}`} onPress={() => router.push({ pathname: "/customer/[id]/edit", params: { id: customer.id } })} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xxxl }]} showsVerticalScrollIndicator={false}>
        {!customer.isActive && (
          <View style={[styles.banner, { backgroundColor: withAlpha(colors.warning, 0.12), borderColor: withAlpha(colors.warning, 0.3) }]}>
            <Archive size={18} color={colors.warning} />
            <AppText variant="caption" style={[styles.flex, { color: colors.warning }]}>
              Archived. Restore this customer to choose them for new sales.
            </AppText>
          </View>
        )}

        <View style={styles.profile}>
          <CustomerAvatar name={customer.name} size={64} />
          <AppText variant="title" style={styles.center}>
            {customer.name}
          </AppText>
          <AppText tone="secondary">{phone}</AppText>
        </View>

        <View style={styles.actions}>
          <Button label="Call" icon={Phone} variant="soft" onPress={() => void open(`tel:${customer.phone}`, "the phone app")} style={styles.flex} />
          <Button label="Message" icon={MessageSquareText} variant="soft" onPress={() => void open(`sms:${customer.phone}`, "messages")} style={styles.flex} />
          {customer.isActive && <Button label="Sell" icon={ShoppingCart} onPress={sellTo} style={styles.flex} />}
        </View>

        {(customer.address || customer.note) && (
          <Card style={styles.details}>
            {customer.address && <Detail label="Address" value={customer.address} />}
            {customer.address && customer.note && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            {customer.note && <Detail label="Note" value={customer.note} />}
          </Card>
        )}

        <StatGrid
          items={[
            { label: "Spent", value: formatMoney(customer.spent, currency), hint: "After returns", icon: ReceiptText, tone: "primary" },
            {
              label: "Sales",
              value: String(customer.saleCount),
              hint: customer.lastSaleAt ? `Last ${formatDateTime(customer.lastSaleAt)}` : "None yet",
              icon: ShoppingCart,
              tone: "info",
            },
          ]}
        />

        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            Past sales
          </AppText>
          {history}
        </View>

        <Button
          label={customer.isActive ? "Archive customer" : "Restore customer"}
          icon={customer.isActive ? Archive : ArchiveRestore}
          variant="soft"
          loading={busy}
          disabled={busy}
          onPress={toggleArchived}
        />
      </ScrollView>
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" tone="secondary">
        {label}
      </AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    flex: 1,
    textAlign: "center",
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
  },
  profile: {
    alignItems: "center",
    gap: Spacing.xs,
  },
  center: {
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  details: {
    paddingVertical: Spacing.xs,
  },
  detail: {
    gap: Spacing.xxs,
    paddingVertical: Spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  section: {
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
});
