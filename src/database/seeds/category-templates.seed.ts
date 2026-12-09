import type { BusinessType } from "@/domain/business-type";
import { CATEGORY_COLORS as C } from "@/domain/category";

import type { SqlExecutor } from "../types/database.types";
import { nowIso } from "../utils";

type TemplateDefinition = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
};

export function categoryTemplateId(businessType: BusinessType, slug: string): string {
  return `tpl_${businessType}_${slug}`;
}

const DEFINITIONS: Record<BusinessType, readonly TemplateDefinition[]> = {
  grocery_general_store: [
    { slug: "beverages", name: "Beverages", description: "Soft drinks, juices, tea and coffee", icon: "cup-soda", color: C.sky },
    { slug: "snacks", name: "Snacks", description: "Chips, biscuits and namkeen", icon: "cookie", color: C.amber },
    { slug: "dairy", name: "Dairy", description: "Milk, curd, paneer and butter", icon: "milk", color: C.blue },
    { slug: "personal_care", name: "Personal Care", description: "Soap, shampoo and toiletries", icon: "spray-can", color: C.pink },
    { slug: "household", name: "Household", description: "Cleaning and home essentials", icon: "house", color: C.teal },
    { slug: "food_grains", name: "Food & Grains", description: "Rice, flour, pulses and spices", icon: "wheat", color: C.yellow },
    { slug: "frozen_foods", name: "Frozen Foods", description: "Ice cream and frozen items", icon: "snowflake", color: C.sky },
    { slug: "bakery", name: "Bakery", description: "Bread, cakes and pastries", icon: "croissant", color: C.brown },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  clothing_fashion: [
    { slug: "mens", name: "Men's Clothing", description: "Shirts, trousers and more", icon: "shirt", color: C.blue },
    { slug: "womens", name: "Women's Clothing", description: "Kurtas, sarees, dresses and more", icon: "shirt", color: C.pink },
    { slug: "kids", name: "Kids' Clothing", description: "Clothes for children", icon: "baby", color: C.amber },
    { slug: "footwear", name: "Footwear", description: "Shoes, sandals and slippers", icon: "footprints", color: C.brown },
    { slug: "accessories", name: "Accessories", description: "Belts, watches and jewellery", icon: "watch", color: C.violet },
    { slug: "bags", name: "Bags", description: "Handbags, backpacks and wallets", icon: "shopping-bag", color: C.orange },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  electronics: [
    { slug: "mobile_phones", name: "Mobile Phones", description: "Smartphones and feature phones", icon: "smartphone", color: C.blue },
    { slug: "computers", name: "Computers", description: "Laptops, desktops and tablets", icon: "laptop", color: C.violet },
    { slug: "accessories", name: "Accessories", description: "Chargers, cables and cases", icon: "cable", color: C.teal },
    { slug: "home_appliances", name: "Home Appliances", description: "Fridges, fans and kitchen appliances", icon: "refrigerator", color: C.sky },
    { slug: "audio_video", name: "Audio & Video", description: "Speakers, headphones and TVs", icon: "headphones", color: C.orange },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  pharmacy: [
    { slug: "medicines", name: "Medicines", description: "Prescription and OTC medicines", icon: "pill", color: C.red },
    { slug: "personal_care", name: "Personal Care", description: "Hygiene and skin care", icon: "spray-can", color: C.pink },
    { slug: "healthcare_equipment", name: "Healthcare Equipment", description: "BP monitors, thermometers and more", icon: "stethoscope", color: C.blue },
    { slug: "vitamins_supplements", name: "Vitamins & Supplements", description: "Vitamins and nutrition", icon: "tablets", color: C.green },
    { slug: "baby_care", name: "Baby Care", description: "Diapers, baby food and care", icon: "baby", color: C.amber },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  restaurant_cafe: [
    { slug: "food", name: "Food", description: "Main dishes and meals", icon: "utensils", color: C.orange },
    { slug: "beverages", name: "Beverages", description: "Tea, coffee and drinks", icon: "coffee", color: C.brown },
    { slug: "snacks", name: "Snacks", description: "Momo, chowmein and light bites", icon: "cookie", color: C.amber },
    { slug: "desserts", name: "Desserts", description: "Sweets and ice cream", icon: "ice-cream-cone", color: C.pink },
    { slug: "combos", name: "Combos", description: "Meal sets and combo offers", icon: "layers", color: C.violet },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  beauty_salon: [
    { slug: "hair_care", name: "Hair Care", description: "Shampoo, oils and hair products", icon: "scissors", color: C.violet },
    { slug: "skin_care", name: "Skin Care", description: "Creams, serums and face wash", icon: "droplet", color: C.sky },
    { slug: "beauty_products", name: "Beauty Products", description: "Makeup and cosmetics", icon: "sparkles", color: C.pink },
    { slug: "services", name: "Services", description: "Haircuts, facials and treatments", icon: "hand-heart", color: C.orange },
    { slug: "accessories", name: "Accessories", description: "Clips, brushes and tools", icon: "gem", color: C.teal },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  hardware: [
    { slug: "electrical", name: "Electrical", description: "Wires, switches and bulbs", icon: "zap", color: C.yellow },
    { slug: "plumbing", name: "Plumbing", description: "Pipes, taps and fittings", icon: "wrench", color: C.blue },
    { slug: "tools", name: "Tools", description: "Hand and power tools", icon: "hammer", color: C.red },
    { slug: "building_materials", name: "Building Materials", description: "Cement, rods and bricks", icon: "brick-wall", color: C.brown },
    { slug: "paint", name: "Paint", description: "Paints, primers and brushes", icon: "paint-roller", color: C.violet },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
  other: [
    { slug: "general", name: "General", description: "General products", icon: "package", color: C.orange },
    { slug: "services", name: "Services", description: "Services you offer", icon: "handshake", color: C.teal },
    { slug: "other", name: "Other", description: "Everything else", icon: "tag", color: C.stone },
  ],
};

export type CategoryTemplateSeed = {
  id: string;
  businessType: BusinessType;
  name: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
};

export const CATEGORY_TEMPLATE_SEEDS: readonly CategoryTemplateSeed[] = (
  Object.entries(DEFINITIONS) as [BusinessType, readonly TemplateDefinition[]][]
).flatMap(([businessType, definitions]) =>
  definitions.map(({ slug, ...rest }, index) => ({
    id: categoryTemplateId(businessType, slug),
    businessType,
    sortOrder: index + 1,
    ...rest,
  })),
);

export async function seedCategoryTemplates(tx: SqlExecutor): Promise<void> {
  const timestamp = nowIso();
  for (const template of CATEGORY_TEMPLATE_SEEDS) {
    await tx.run(
      `INSERT OR IGNORE INTO category_templates (id, business_type, name, description, icon, color, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [template.id, template.businessType, template.name, template.description, template.icon, template.color, template.sortOrder, timestamp],
    );
  }
}
