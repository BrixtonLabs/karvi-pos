import { useRouter } from "expo-router";
import Package from "lucide-react-native/icons/package";
import PackagePlus from "lucide-react-native/icons/package-plus";
import Tags from "lucide-react-native/icons/tags";
import { useState } from "react";

import {
  ChipGroup,
  EmptyState,
  IconButton,
  Screen,
  ScreenHeader,
  SearchField,
  Section,
  StatGrid,
} from "@/components/ui";
import { useCategories } from "@/features/categories/hooks/use-categories";

import { ALL_CATEGORIES, PRODUCT_STATS } from "./products-data";

export function ProductsScreen() {
  const router = useRouter();
  const { active } = useCategories();
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);

  const categoryOptions = [ALL_CATEGORIES, ...active.map((c) => c.name)];
  const selectedCategory = categoryOptions.includes(category) ? category : ALL_CATEGORIES;
  const stats = PRODUCT_STATS.map((stat) => (stat.label === "Categories" ? { ...stat, value: String(active.length) } : stat));
  const manageCategories = () => router.push("/categories");

  return (
    <Screen
      header={
        <ScreenHeader
          title="Products"
          subtitle="Catalogue, inventory and stock"
          action={<IconButton icon={PackagePlus} label="Add product" filled />}
        />
      }
    >
      <SearchField placeholder="Search by name, SKU or barcode" />
      <StatGrid items={stats} />
      <Section title="Categories" actionLabel="Manage" onActionPress={manageCategories}>
        {active.length > 0 ? (
          <ChipGroup options={categoryOptions} selected={selectedCategory} onSelect={setCategory} />
        ) : (
          <EmptyState
            icon={Tags}
            title="No categories"
            message="Group your products into categories to find them faster."
            actionLabel="Add category"
            onActionPress={manageCategories}
          />
        )}
      </Section>
      <Section title="Product catalogue">
        <EmptyState
          icon={Package}
          title="No products yet"
          message="Add your first product with its price, stock and unit."
          actionLabel="Add product"
        />
      </Section>
    </Screen>
  );
}
