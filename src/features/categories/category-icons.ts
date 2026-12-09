import { createElement, type ReactElement } from "react";
import type { LucideIcon, LucideProps } from "lucide-react-native";
import Apple from "lucide-react-native/icons/apple";
import Baby from "lucide-react-native/icons/baby";
import Beef from "lucide-react-native/icons/beef";
import Bike from "lucide-react-native/icons/person-cycling";
import Book from "lucide-react-native/icons/book";
import BrickWall from "lucide-react-native/icons/brick-wall";
import Briefcase from "lucide-react-native/icons/briefcase";
import Cable from "lucide-react-native/icons/cable";
import Candy from "lucide-react-native/icons/candy";
import Car from "lucide-react-native/icons/car";
import Carrot from "lucide-react-native/icons/carrot";
import Coffee from "lucide-react-native/icons/coffee";
import Cookie from "lucide-react-native/icons/cookie";
import Croissant from "lucide-react-native/icons/croissant";
import CupSoda from "lucide-react-native/icons/cup-soda";
import Droplet from "lucide-react-native/icons/droplet";
import Dumbbell from "lucide-react-native/icons/dumbbell";
import Egg from "lucide-react-native/icons/egg";
import Fish from "lucide-react-native/icons/fish";
import Flower from "lucide-react-native/icons/flower";
import Footprints from "lucide-react-native/icons/footprints";
import Gamepad2 from "lucide-react-native/icons/gamepad-2";
import Gem from "lucide-react-native/icons/gem";
import Gift from "lucide-react-native/icons/gift";
import Glasses from "lucide-react-native/icons/glasses";
import Hammer from "lucide-react-native/icons/hammer";
import HandHeart from "lucide-react-native/icons/hand-heart";
import Handshake from "lucide-react-native/icons/handshake";
import Headphones from "lucide-react-native/icons/headphones";
import Heart from "lucide-react-native/icons/heart";
import House from "lucide-react-native/icons/house";
import IceCreamCone from "lucide-react-native/icons/ice-cream-cone";
import Lamp from "lucide-react-native/icons/lamp";
import Laptop from "lucide-react-native/icons/laptop";
import Layers from "lucide-react-native/icons/layers";
import Leaf from "lucide-react-native/icons/leaf";
import Milk from "lucide-react-native/icons/milk";
import Package from "lucide-react-native/icons/package";
import PaintRoller from "lucide-react-native/icons/paint-roller";
import Pen from "lucide-react-native/icons/pen";
import Pill from "lucide-react-native/icons/pill";
import Pizza from "lucide-react-native/icons/pizza";
import Refrigerator from "lucide-react-native/icons/refrigerator";
import Sandwich from "lucide-react-native/icons/sandwich";
import Scissors from "lucide-react-native/icons/scissors";
import Shirt from "lucide-react-native/icons/shirt";
import ShoppingBag from "lucide-react-native/icons/shopping-bag";
import Smartphone from "lucide-react-native/icons/smartphone";
import Snowflake from "lucide-react-native/icons/snowflake";
import Sofa from "lucide-react-native/icons/sofa";
import Sparkles from "lucide-react-native/icons/sparkles";
import SprayCan from "lucide-react-native/icons/spray-can";
import Star from "lucide-react-native/icons/star";
import Stethoscope from "lucide-react-native/icons/stethoscope";
import Tablets from "lucide-react-native/icons/tablets";
import Tag from "lucide-react-native/icons/tag";
import Utensils from "lucide-react-native/icons/utensils";
import Watch from "lucide-react-native/icons/watch";
import Wheat from "lucide-react-native/icons/wheat";
import Wine from "lucide-react-native/icons/wine";
import Wrench from "lucide-react-native/icons/wrench";
import Zap from "lucide-react-native/icons/zap";

import { CATEGORY_ICON_NAMES, isCategoryIconName, type CategoryIconName } from "./category-icon-names";

const ICONS: Record<CategoryIconName, LucideIcon> = {
  "cup-soda": CupSoda,
  cookie: Cookie,
  milk: Milk,
  "spray-can": SprayCan,
  house: House,
  wheat: Wheat,
  snowflake: Snowflake,
  croissant: Croissant,
  tag: Tag,
  shirt: Shirt,
  baby: Baby,
  footprints: Footprints,
  watch: Watch,
  "shopping-bag": ShoppingBag,
  smartphone: Smartphone,
  laptop: Laptop,
  cable: Cable,
  refrigerator: Refrigerator,
  headphones: Headphones,
  pill: Pill,
  stethoscope: Stethoscope,
  tablets: Tablets,
  utensils: Utensils,
  coffee: Coffee,
  "ice-cream-cone": IceCreamCone,
  layers: Layers,
  scissors: Scissors,
  droplet: Droplet,
  sparkles: Sparkles,
  "hand-heart": HandHeart,
  gem: Gem,
  zap: Zap,
  wrench: Wrench,
  hammer: Hammer,
  "brick-wall": BrickWall,
  "paint-roller": PaintRoller,
  package: Package,
  handshake: Handshake,
  gift: Gift,
  apple: Apple,
  carrot: Carrot,
  beef: Beef,
  fish: Fish,
  egg: Egg,
  candy: Candy,
  pizza: Pizza,
  sandwich: Sandwich,
  wine: Wine,
  book: Book,
  pen: Pen,
  "gamepad-2": Gamepad2,
  dumbbell: Dumbbell,
  flower: Flower,
  leaf: Leaf,
  car: Car,
  bike: Bike,
  briefcase: Briefcase,
  glasses: Glasses,
  lamp: Lamp,
  sofa: Sofa,
  heart: Heart,
  star: Star,
};

export const CATEGORY_ICON_OPTIONS: readonly { name: CategoryIconName; icon: LucideIcon }[] = CATEGORY_ICON_NAMES.map((name) => ({
  name,
  icon: ICONS[name],
}));

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return isCategoryIconName(name) ? ICONS[name] : Tag;
}

export function renderCategoryIcon(name: string | null | undefined, props: LucideProps): ReactElement {
  return createElement(categoryIcon(name), props);
}
