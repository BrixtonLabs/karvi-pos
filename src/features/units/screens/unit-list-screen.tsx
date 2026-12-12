import { useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Plus from "lucide-react-native/icons/plus";
import Ruler from "lucide-react-native/icons/ruler";
import Search from "lucide-react-native/icons/search";
import { Fragment, useState, type ReactNode } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, ChipGroup, EmptyState, IconButton, Screen, ScreenHeader, SearchField, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { UnitWithUsage } from "@/domain/unit";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { UnitRow } from "../components/unit-row";
import { useUnitActions, useUnits } from "../hooks/use-units";

const FILTERS = ["Active", "Archived"] as const;
type Filter = (typeof FILTERS)[number];

function UnitList({ units, renderTrailing }: { units: UnitWithUsage[]; renderTrailing?: (unit: UnitWithUsage) => ReactNode }) {
  const router = useRouter();
  const colors = useThemeColors();

  return (
    <Card style={styles.list}>
      {units.map((unit, index) => (
        <Fragment key={unit.id}>
          {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <UnitRow
            unit={unit}
            onPress={unit.isDefault ? undefined : () => router.push({ pathname: "/units/[id]", params: { id: unit.id } })}
            trailing={renderTrailing?.(unit)}
          />
        </Fragment>
      ))}
    </Card>
  );
}

export function UnitListScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { all, units, builtIn, custom, archived, loading, error, reload } = useUnits();
  const { setArchived } = useUnitActions();
  const [filter, setFilter] = useState<Filter>("Active");
  const [query, setQuery] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const term = query.trim().toLowerCase();
  const matches = (unit: UnitWithUsage) => !term || unit.name.toLowerCase().includes(term) || unit.symbol.toLowerCase().includes(term);
  const addUnit = () => router.push("/units/new");

  const restore = async (unit: UnitWithUsage) => {
    setRestoringId(unit.id);
    try {
      await setArchived(unit.id, false);
    } catch (restoreError) {
      Alert.alert("Couldn't restore unit", restoreError instanceof Error ? restoreError.message : String(restoreError));
    } finally {
      setRestoringId(null);
    }
  };

  const header = (
    <View style={styles.header}>
      <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/more"))} />
      <ScreenHeader
        title="Units"
        subtitle={loading && all.length === 0 ? "Loading…" : `${units.length} active · ${archived.length} archived`}
        action={<IconButton icon={Plus} label="Add unit" filled onPress={addUnit} />}
      />
    </View>
  );

  let content: ReactNode;
  if (error) {
    content = <EmptyState icon={CircleAlert} title="Couldn't load units" message={error} actionLabel="Try again" onActionPress={reload} />;
  } else if (loading && all.length === 0) {
    content = (
      <View style={styles.loading}>
        <LoadingSpinner color={colors.primary} />
      </View>
    );
  } else if (filter === "Archived") {
    const shown = archived.filter(matches);
    content =
      shown.length > 0 ? (
        <UnitList
          units={shown}
          renderTrailing={(unit) => (
            <Button label="Restore" variant="soft" size="sm" loading={restoringId === unit.id} onPress={() => restore(unit)} />
          )}
        />
      ) : (
        <EmptyState
          icon={term ? Search : Archive}
          title={term ? "No matches" : "Nothing archived"}
          message={term ? `No archived unit matches "${query.trim()}".` : "Units you archive will appear here so you can restore them."}
        />
      );
  } else {
    const shownCustom = custom.filter(matches);
    const shownBuiltIn = builtIn.filter(matches);
    content =
      term && shownCustom.length + shownBuiltIn.length === 0 ? (
        <EmptyState icon={Search} title="No matches" message={`No unit matches "${query.trim()}".`} />
      ) : (
        <View style={styles.sections}>
          <Section title="Your units" actionLabel={shownCustom.length > 0 ? "Add" : undefined} onActionPress={addUnit}>
            {shownCustom.length > 0 ? (
              <UnitList units={shownCustom} />
            ) : term ? (
              <AppText variant="caption" tone="muted">
                No custom unit matches.
              </AppText>
            ) : (
              <EmptyState
                icon={Ruler}
                title="No custom units yet"
                message="Add the units you really sell in, such as a strip, bundle or tray."
                actionLabel="Add unit"
                onActionPress={addUnit}
              />
            )}
          </Section>
          {shownBuiltIn.length > 0 && (
            <Section title="Built-in units">
              <AppText variant="caption" tone="secondary">
                These come with Karvi and can&apos;t be edited or archived.
              </AppText>
              <UnitList units={shownBuiltIn} />
            </Section>
          )}
        </View>
      );
  }

  return (
    <Screen header={header}>
      <View style={styles.controls}>
        <SearchField placeholder="Search units" value={query} onChangeText={setQuery} />
        <ChipGroup options={FILTERS} selected={filter} onSelect={setFilter} />
      </View>
      {content}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.lg,
    alignItems: "flex-start",
  },
  controls: {
    gap: Spacing.md,
  },
  sections: {
    gap: Spacing.xxl,
  },
  list: {
    paddingVertical: Spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44 + Spacing.md,
  },
  loading: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
});
