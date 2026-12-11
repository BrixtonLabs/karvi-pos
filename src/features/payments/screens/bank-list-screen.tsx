import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Landmark from "lucide-react-native/icons/landmark";
import Plus from "lucide-react-native/icons/plus";
import { useState, type ReactNode } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, EmptyState, IconButton, Screen, ScreenHeader, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Bank } from "@/domain/payment";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { BankList } from "../components/bank-list";
import { useBankActions, useBanks } from "../hooks/use-banks";

export function BankListScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { all, banks, archived, loading, error, reload } = useBanks();
  const { setArchived } = useBankActions();
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const addBank = () => router.push("/banks/new");
  const openBank = (bank: Bank) => router.push({ pathname: "/banks/[id]", params: { id: bank.id } });

  const restore = async (bank: Bank) => {
    setRestoringId(bank.id);
    try {
      await setArchived(bank.id, false);
    } catch (restoreError) {
      Alert.alert("Couldn't restore bank", restoreError instanceof Error ? restoreError.message : String(restoreError));
    } finally {
      setRestoringId(null);
    }
  };

  const header = (
    <View style={styles.header}>
      <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/more"))} />
      <ScreenHeader
        title="Banks"
        subtitle={loading ? "Loading…" : `${banks.length} active · ${archived.length} archived`}
        action={<IconButton icon={Plus} label="Add bank" filled onPress={addBank} />}
      />
    </View>
  );

  let content: ReactNode;
  if (error) {
    content = <EmptyState icon={CircleAlert} title="Couldn't load banks" message={error} actionLabel="Try again" onActionPress={reload} />;
  } else if (loading) {
    content = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (all.length === 0) {
    content = (
      <EmptyState
        icon={Landmark}
        title="No banks yet"
        message="Add the bank accounts your customers transfer money to. You can add as many as you need."
        actionLabel="Add bank"
        onActionPress={addBank}
      />
    );
  } else {
    content = (
      <View style={styles.sections}>
        <Section title="Your banks" actionLabel="Add" onActionPress={addBank}>
          {banks.length > 0 ? (
            <BankList banks={banks} onPress={openBank} />
          ) : (
            <AppText variant="caption" tone="muted">
              All your banks are archived. Add one or restore one below.
            </AppText>
          )}
        </Section>
        {archived.length > 0 && (
          <Section title="Archived">
            <AppText variant="caption" tone="secondary">
              Archived banks can&apos;t be chosen for new sales. Old sales keep them.
            </AppText>
            <BankList
              banks={archived}
              onPress={openBank}
              renderTrailing={(bank) => (
                <Button label="Restore" variant="soft" size="sm" loading={restoringId === bank.id} onPress={() => void restore(bank)} />
              )}
            />
          </Section>
        )}
      </View>
    );
  }

  return <Screen header={header}>{content}</Screen>;
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.lg,
    alignItems: "flex-start",
  },
  sections: {
    gap: Spacing.xxl,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
});
