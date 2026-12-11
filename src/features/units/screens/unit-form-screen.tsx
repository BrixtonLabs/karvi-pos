import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import Archive from "lucide-react-native/icons/archive";
import ArchiveRestore from "lucide-react-native/icons/archive-arrow-up";
import Check from "lucide-react-native/icons/check";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import Info from "lucide-react-native/icons/info";
import Lock from "lucide-react-native/icons/lock";
import Trash from "lucide-react-native/icons/trash-2";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { AppText, Button, Card, ChipGroup, EmptyState, IconBadge, IconButton, PressableScale, TextField } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { UNIT_NAME_MAX, UNIT_SYMBOL_MAX, UNIT_TYPE_LABELS, UNIT_TYPES, type UnitWithUsage } from "@/domain/unit";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import { useUnitActions, useUnits } from "../hooks/use-units";
import { NEW_UNIT_DEFAULTS, toUnitFormInput, unitFormSchema, type UnitFormInput, type UnitFormValues } from "../schemas/unit.schema";
import { UnitNameTakenError } from "../services/unit.service";
import { UNIT_TYPE_ICONS, unitUsageLabel } from "../unit-presentation";

const SAVE_ERROR = "We couldn't save this unit. Please try again.";

export function NewUnitScreen() {
  return <UnitForm />;
}

export function EditUnitScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { all, loading } = useUnits();
  const found = all.find((unit) => unit.id === id);
  const [lastFound, setLastFound] = useState(found);
  if (found && found !== lastFound) setLastFound(found);
  const unit = found ?? (lastFound?.id === id ? lastFound : undefined);

  if (unit && !unit.isDefault) return <UnitForm key={unit.id} unit={unit} />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/units"));

  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      {unit ? (
        <EmptyState
          icon={Lock}
          title="Built-in unit"
          message={`${unit.name} comes with Karvi and can't be edited.`}
          actionLabel="Go back"
          onActionPress={goBack}
        />
      ) : loading ? (
        <LoadingSpinner color={colors.primary} />
      ) : (
        <EmptyState icon={CircleAlert} title="Unit not found" message="It may have been deleted." actionLabel="Go back" onActionPress={goBack} />
      )}
    </View>
  );
}

function UnitForm({ unit }: { unit?: UnitWithUsage }) {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { create, update, setArchived, remove } = useUnitActions();
  const [busy, setBusy] = useState(false);
  const isEdit = unit !== undefined;

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = useForm<UnitFormInput, unknown, UnitFormValues>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: unit ? toUnitFormInput(unit) : NEW_UNIT_DEFAULTS,
    mode: "onTouched",
  });
  const [name, symbol, unitType] = useWatch({ control, name: ["name", "symbol", "unitType"] });

  const close = () => (router.canGoBack() ? router.back() : router.replace("/units"));

  const save = handleSubmit(async (values) => {
    clearErrors("root");
    try {
      if (unit) await update(unit.id, values);
      else await create(values);
      close();
    } catch (error) {
      if (error instanceof UnitNameTakenError) {
        setError("name", { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[units] Failed to save unit", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  const runAction = async (failureTitle: string, action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      close();
    } catch (error) {
      setBusy(false);
      Alert.alert(failureTitle, error instanceof Error ? error.message : String(error));
    }
  };

  const toggleArchived = () => {
    if (!unit) return;
    if (!unit.isActive) return void runAction("Couldn't restore unit", () => setArchived(unit.id, false));
    Alert.alert(
      `Archive "${unit.name}"?`,
      unit.productCount > 0
        ? "It will be hidden when you add products. Products that already use it keep it. You can restore it any time from Archived."
        : "It will be hidden when you add products. You can restore it any time from Archived.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Archive", style: "destructive", onPress: () => void runAction("Couldn't archive unit", () => setArchived(unit.id, true)) },
      ],
    );
  };

  const confirmDelete = () => {
    if (!unit) return;
    Alert.alert(`Delete "${unit.name}"?`, "This removes the unit permanently. You can't undo this.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void runAction("Couldn't delete unit", () => remove(unit.id)) },
    ]);
  };

  const saveError = errors.root?.save?.message;
  const working = isSubmitting || busy;
  const previewName = name.trim() || "Unit name";
  const previewSymbol = symbol.trim();

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={X} label="Close" onPress={close} />
        <AppText variant="heading" accessibilityRole="header">
          {isEdit ? "Edit unit" : "New unit"}
        </AppText>
        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Card style={styles.preview}>
          <IconBadge icon={UNIT_TYPE_ICONS[unitType]} size={56} />
          <View style={styles.previewText}>
            <AppText variant="heading" numberOfLines={1} tone={name.trim() ? "default" : "muted"}>
              {previewSymbol ? `${previewName} (${previewSymbol})` : previewName}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {UNIT_TYPE_LABELS[unitType]}
              {unit ? ` · ${unitUsageLabel(unit.productCount)}` : ""}
              {unit && !unit.isActive ? " · Archived" : ""}
            </AppText>
          </View>
        </Card>

        <Controller
          control={control}
          name="name"
          render={({ field: { ref, value, onChange, onBlur }, fieldState }) => (
            <TextField
              ref={ref}
              label="Name"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={fieldState.error?.message}
              placeholder="e.g. Strip"
              autoCapitalize="words"
              maxLength={UNIT_NAME_MAX}
              autoFocus={!isEdit}
              returnKeyType="next"
            />
          )}
        />

        <Controller
          control={control}
          name="symbol"
          render={({ field: { ref, value, onChange, onBlur }, fieldState }) => (
            <TextField
              ref={ref}
              label="Symbol"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={fieldState.error?.message}
              hint="Short form shown next to quantities and prices"
              placeholder="e.g. strip"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={UNIT_SYMBOL_MAX}
            />
          )}
        />

        <View style={styles.group}>
          <AppText variant="label">
            Unit type
            <AppText variant="label" tone="primary"> *</AppText>
          </AppText>
          <Controller
            control={control}
            name="unitType"
            render={({ field }) => (
              <ChipGroup options={UNIT_TYPES} selected={field.value} labelFor={(type) => UNIT_TYPE_LABELS[type]} onSelect={field.onChange} />
            )}
          />
          <AppText variant="caption" tone="muted">
            What the unit measures. Use Packaging for things like packets, strips and bundles.
          </AppText>
        </View>

        {unit &&
          (unit.productCount > 0 ? (
            <View style={[styles.note, { backgroundColor: colors.accent }]}>
              <Info size={18} color={colors.primary} />
              <AppText variant="caption" tone="secondary" style={styles.noteText}>
                {unitUsageLabel(unit.productCount)}, so it can&apos;t be deleted. Archive it to stop using it for new products.
              </AppText>
            </View>
          ) : (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Delete unit"
              disabled={working}
              onPress={confirmDelete}
              style={[styles.delete, { borderColor: withAlpha(colors.danger, 0.3) }]}
            >
              <Trash size={18} color={colors.danger} />
              <AppText variant="label" style={{ color: colors.danger }}>
                Delete unit
              </AppText>
            </PressableScale>
          ))}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        {saveError && (
          <View
            accessibilityRole="alert"
            style={[styles.error, { backgroundColor: withAlpha(colors.danger, 0.1), borderColor: withAlpha(colors.danger, 0.3) }]}
          >
            <CircleAlert size={18} color={colors.danger} />
            <AppText variant="caption" style={[styles.noteText, { color: colors.danger }]}>
              {saveError}
            </AppText>
          </View>
        )}
        <View style={styles.actions}>
          {unit && (
            <Button
              label={unit.isActive ? "Archive" : "Restore"}
              icon={unit.isActive ? Archive : ArchiveRestore}
              variant="soft"
              size="lg"
              disabled={working}
              onPress={toggleArchived}
              style={styles.secondary}
            />
          )}
          <Button
            label={isSubmitting ? "Saving…" : isEdit ? "Save changes" : "Add unit"}
            icon={Check}
            size="lg"
            loading={isSubmitting}
            disabled={busy || (isEdit && !isDirty)}
            onPress={save}
            style={styles.primary}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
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
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarSpacer: {
    width: 44,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  preview: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  previewText: {
    flex: 1,
    gap: Spacing.xxs,
  },
  note: {
    flexDirection: "row",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  noteText: {
    flex: 1,
  },
  group: {
    gap: Spacing.sm,
  },
  delete: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    minHeight: 48,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  secondary: {
    flex: 1,
  },
  primary: {
    flex: 2,
  },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
