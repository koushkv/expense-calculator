import {
  Armchair, Bath, BrickWall, CookingPot, DoorOpen, Droplets, Fan, Fence, Grid3x3, Hammer, HardHat, Lamp,
  Lightbulb, Package, PaintRoller, Paintbrush, Plug, Refrigerator, Ruler, Shapes, ShowerHead, Sofa, Sprout,
  Stamp, Trash, Trees, Truck, WashingMachine, Wrench, Zap, Drill, Construction, Blinds, Building, KeyRound, Receipt,
  type LucideIcon,
} from 'lucide-react';
import type { ColorKey } from './types';

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  brick: BrickWall,
  package: Package,
  hardhat: HardHat,
  construction: Construction,
  droplets: Droplets,
  shower: ShowerHead,
  bath: Bath,
  wrench: Wrench,
  zap: Zap,
  plug: Plug,
  bulb: Lightbulb,
  lamp: Lamp,
  fan: Fan,
  paint: PaintRoller,
  brush: Paintbrush,
  grid: Grid3x3,
  hammer: Hammer,
  drill: Drill,
  door: DoorOpen,
  blinds: Blinds,
  fridge: Refrigerator,
  washer: WashingMachine,
  kitchen: CookingPot,
  sofa: Sofa,
  chair: Armchair,
  truck: Truck,
  stamp: Stamp,
  ruler: Ruler,
  trash: Trash,
  fence: Fence,
  garden: Trees,
  plant: Sprout,
  building: Building,
  key: KeyRound,
  receipt: Receipt,
  shapes: Shapes,
};

/** Pick a sensible icon for a category the user typed in. */
const ICON_HINTS: [RegExp, string][] = [
  [/roof|terrace|waterproof|ceiling/i, 'building'],
  [/tile|floor|marble|granite|stone|grout/i, 'grid'],
  [/paint|putty|polish|primer|texture/i, 'paint'],
  [/door/i, 'door'],
  [/window|glass|curtain|blind/i, 'blinds'],
  [/sofa|furniture|chair|bed|decor|interior/i, 'sofa'],
  [/light|lamp|bulb|fan/i, 'bulb'],
  [/electric|wire|wiring|switch|socket|inverter|solar/i, 'zap'],
  [/plumb|pipe|water|tank|bath|toilet|sanitary|tap|motor/i, 'droplets'],
  [/kitchen|chimney|stove|modular/i, 'kitchen'],
  [/applian|fridge|washing|\bac\b|air ?con|tv|geyser/i, 'fridge'],
  [/garden|plant|tree|lawn|landscap/i, 'garden'],
  [/gate|fence|grill|steel|iron|weld|railing/i, 'fence'],
  [/design|architect|plan|consult|engineer|drawing/i, 'ruler'],
  [/permit|fee|tax|approval|legal|stamp|registration/i, 'stamp'],
  [/clean|debris|waste|garbage|demoli/i, 'trash'],
  [/transport|truck|delivery|freight|tempo|lorry|shifting/i, 'truck'],
  [/cement|sand|brick|material|concrete|aggregate|hardware/i, 'brick'],
  [/labou?r|mason|worker|wage|contract|helper|salary/i, 'hardhat'],
  [/wood|carpent|cupboard|wardrobe|ply/i, 'hammer'],
  [/tool|drill|machine|rent|hire/i, 'drill'],
  [/key|lock|security|cctv/i, 'key'],
];

export function guessIcon(name: string): string {
  return ICON_HINTS.find(([re]) => re.test(name))?.[1] ?? 'receipt';
}

export function categoryIcon(key: string | undefined): LucideIcon {
  return (key && CATEGORY_ICONS[key]) || Shapes;
}

/** Solid iOS system colours with a white glyph (always shown next to the category name, never colour alone). */
const SYSTEM: Record<ColorKey, string> = {
  blue: '#007aff',
  orange: '#ff9500',
  teal: '#30b0c7',
  amber: '#f5b400',
  pink: '#ff2d55',
  green: '#34c759',
  violet: '#af52de',
  red: '#ff3b30',
  cyan: '#32ade6',
  slate: '#8e8e93',
  lime: '#00c7be',
  indigo: '#5856d6',
};

export const CATEGORY_COLORS = Object.keys(SYSTEM) as ColorKey[];

export function categoryColor(key: ColorKey | undefined): string {
  return SYSTEM[key ?? 'slate'] ?? SYSTEM.slate;
}
