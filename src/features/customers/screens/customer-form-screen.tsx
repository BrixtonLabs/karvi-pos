import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import FileText from "lucide-react-native/icons/file-text";
import MapPin from "lucide-react-native/icons/map-pin";
import Phone from "lucide-react-native/icons/phone";
import UserRound from "lucide-react-native/icons/user-round";
import { FormProvider, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { EditSection, EditSheet, FormTextField as BaseTextField } from "@/components/form";
import { EmptyState } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { CUSTOMER_ADDRESS_MAX, CUSTOMER_NAME_MAX, CUSTOMER_NOTE_MAX, CUSTOMER_PHONE_MAX, type Customer } from "@/domain/customer";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useCartStore } from "@/stores/cart-store";
import { useCustomerStore } from "@/stores/customer-store";

import { useCustomer } from "../hooks/use-customers";
import { customerFormSchema, NEW_CUSTOMER, toCustomerFormInput, type CustomerFormInput, type CustomerFormValues } from "../schemas/customer.schema";
import { CustomerPhoneTakenError } from "../services/customer.service";

const FormTextField = BaseTextField<CustomerFormInput>;

const SAVE_ERROR = "We couldn't save this customer. Please try again.";

export function NewCustomerScreen() {
  const { pick, name, phone } = useLocalSearchParams<{ pick?: string; name?: string; phone?: string }>();
  return <CustomerForm pickForSale={pick === "1"} initial={{ ...NEW_CUSTOMER, name: name ?? "", phone: phone ?? "" }} />;
}

export function EditCustomerScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customer, loading, notFound, error, reload } = useCustomer(id);

  if (customer) return <CustomerForm key={customer.id} customer={customer} />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/customers"));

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

type CustomerFormProps = {
  customer?: Customer;
  initial?: CustomerFormInput;
  pickForSale?: boolean;
};

function CustomerForm({ customer, initial = NEW_CUSTOMER, pickForSale = false }: CustomerFormProps) {
  const router = useRouter();
  const create = useCustomerStore((state) => state.create);
  const update = useCustomerStore((state) => state.update);
  const setCartCustomer = useCartStore((state) => state.setCustomer);

  const methods = useForm<CustomerFormInput, unknown, CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: customer ? toCustomerFormInput(customer) : initial,
    mode: "onTouched",
  });
  const {
    handleSubmit,
    getValues,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty, errors },
  } = methods;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/customers"));

  const save = handleSubmit(async () => {
    clearErrors("root");
    try {
      if (customer) {
        await update(customer.id, getValues());
        close();
        return;
      }
      const created = await create(getValues());
      if (pickForSale) {
        setCartCustomer({ id: created.id, name: created.name, phone: created.phone });
        router.dismissTo("/sale/new");
      } else {
        router.replace({ pathname: "/customer/[id]", params: { id: created.id } });
      }
    } catch (error) {
      if (error instanceof CustomerPhoneTakenError) {
        setError("phone", { message: error.message }, { shouldFocus: true });
      } else {
        console.error("[customers] Failed to save customer", error);
        setError("root.save", { message: SAVE_ERROR });
      }
    }
  });

  return (
    <FormProvider {...methods}>
      <EditSheet
        title={customer ? "Edit customer" : "New customer"}
        onClose={close}
        onSave={save}
        saving={isSubmitting}
        canSave={!isSubmitting && (!customer || isDirty)}
        saveLabel={customer ? "Save changes" : pickForSale ? "Add to sale" : "Add customer"}
        error={errors.root?.save?.message}
      >
        <EditSection title="Contact">
          <FormTextField name="name" label="Name" required icon={UserRound} placeholder="Ram Bahadur Thapa" autoCapitalize="words" maxLength={CUSTOMER_NAME_MAX} autoFocus={!customer} />
          <FormTextField
            name="phone"
            label="Phone"
            required
            icon={Phone}
            placeholder="98XXXXXXXX"
            keyboardType="phone-pad"
            inputMode="tel"
            autoComplete="tel"
            maxLength={CUSTOMER_PHONE_MAX}
            hint="Each customer needs their own number."
          />
        </EditSection>
        <EditSection title="More details" description="Optional.">
          <FormTextField name="address" label="Address" icon={MapPin} placeholder="Tole, city" maxLength={CUSTOMER_ADDRESS_MAX} />
          <FormTextField name="note" label="Note" icon={FileText} placeholder="For example, prefers delivery" multiline maxLength={CUSTOMER_NOTE_MAX} />
        </EditSection>
      </EditSheet>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: Spacing.xl,
  },
});
