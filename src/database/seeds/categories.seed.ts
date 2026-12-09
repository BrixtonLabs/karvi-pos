import type { BusinessType } from "@/domain/business-type";
import type { CategoryTemplate } from "@/domain/category";

/**
 * Category template library. These are reference data, not business-owned rows:
 * onboarding copies the selected type's templates into the new business with fresh UUIDs.
 */
export const CATEGORY_TEMPLATES: Record<BusinessType, readonly CategoryTemplate[]> = {
  grocery: [
    { key: "grocery.beverages", name: "Beverages", icon: "cup-soda" },
    { key: "grocery.snacks", name: "Snacks", icon: "cookie" },
    { key: "grocery.dairy", name: "Dairy", icon: "milk" },
    { key: "grocery.personal_care", name: "Personal Care", icon: "spray-can" },
    { key: "grocery.household", name: "Household", icon: "house" },
    { key: "grocery.food_grains", name: "Food & Grains", icon: "wheat" },
    { key: "grocery.frozen_foods", name: "Frozen Foods", icon: "snowflake" },
    { key: "grocery.bakery", name: "Bakery", icon: "croissant" },
    { key: "grocery.other", name: "Other", icon: "tag" },
  ],
  clothing: [
    { key: "clothing.mens", name: "Men's Clothing", icon: "shirt" },
    { key: "clothing.womens", name: "Women's Clothing", icon: "shirt" },
    { key: "clothing.kids", name: "Kids' Clothing", icon: "baby" },
    { key: "clothing.footwear", name: "Footwear", icon: "footprints" },
    { key: "clothing.accessories", name: "Accessories", icon: "watch" },
    { key: "clothing.bags", name: "Bags", icon: "shopping-bag" },
    { key: "clothing.other", name: "Other", icon: "tag" },
  ],
  electronics: [
    { key: "electronics.mobile_phones", name: "Mobile Phones", icon: "smartphone" },
    { key: "electronics.computers", name: "Computers", icon: "laptop" },
    { key: "electronics.accessories", name: "Accessories", icon: "cable" },
    { key: "electronics.home_appliances", name: "Home Appliances", icon: "refrigerator" },
    { key: "electronics.audio_video", name: "Audio & Video", icon: "headphones" },
    { key: "electronics.other", name: "Other", icon: "tag" },
  ],
  pharmacy: [
    { key: "pharmacy.medicines", name: "Medicines", icon: "pill" },
    { key: "pharmacy.personal_care", name: "Personal Care", icon: "spray-can" },
    { key: "pharmacy.healthcare_equipment", name: "Healthcare Equipment", icon: "stethoscope" },
    { key: "pharmacy.vitamins_supplements", name: "Vitamins & Supplements", icon: "tablets" },
    { key: "pharmacy.baby_care", name: "Baby Care", icon: "baby" },
    { key: "pharmacy.other", name: "Other", icon: "tag" },
  ],
  restaurant: [
    { key: "restaurant.food", name: "Food", icon: "utensils" },
    { key: "restaurant.beverages", name: "Beverages", icon: "coffee" },
    { key: "restaurant.snacks", name: "Snacks", icon: "cookie" },
    { key: "restaurant.desserts", name: "Desserts", icon: "ice-cream-cone" },
    { key: "restaurant.combos", name: "Combos", icon: "layers" },
    { key: "restaurant.other", name: "Other", icon: "tag" },
  ],
  beauty: [
    { key: "beauty.hair_care", name: "Hair Care", icon: "scissors" },
    { key: "beauty.skin_care", name: "Skin Care", icon: "droplet" },
    { key: "beauty.beauty_products", name: "Beauty Products", icon: "sparkles" },
    { key: "beauty.services", name: "Services", icon: "hand-heart" },
    { key: "beauty.accessories", name: "Accessories", icon: "gem" },
    { key: "beauty.other", name: "Other", icon: "tag" },
  ],
  hardware: [
    { key: "hardware.electrical", name: "Electrical", icon: "zap" },
    { key: "hardware.plumbing", name: "Plumbing", icon: "wrench" },
    { key: "hardware.tools", name: "Tools", icon: "hammer" },
    { key: "hardware.building_materials", name: "Building Materials", icon: "brick-wall" },
    { key: "hardware.paint", name: "Paint", icon: "paint-roller" },
    { key: "hardware.other", name: "Other", icon: "tag" },
  ],
  other: [
    { key: "other.general", name: "General", icon: "package" },
    { key: "other.services", name: "Services", icon: "handshake" },
    { key: "other.other", name: "Other", icon: "tag" },
  ],
};

export function getCategoryTemplates(businessType: BusinessType): readonly CategoryTemplate[] {
  return CATEGORY_TEMPLATES[businessType];
}
