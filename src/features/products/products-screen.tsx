import { Package, PackagePlus, Tags } from "lucide-react-native";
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

import { PRODUCT_CATEGORIES, PRODUCT_STATS, type ProductCategory } from "./products-data";

export function ProductsScreen() {
  const [category, setCategory] = useState<ProductCategory>("All");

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
      <StatGrid items={PRODUCT_STATS} />
      <Section title="Categories" actionLabel="Manage">
        <ChipGroup options={PRODUCT_CATEGORIES} selected={category} onSelect={setCategory} />
        <EmptyState
          icon={Tags}
          title="No categories"
          message="Group your products into categories to find them faster."
        />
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
