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

export function categoryIcon(key: string | undefined): LucideIcon {
  return (key && CATEGORY_ICONS[key]) || Shapes;
}

/** Soft tinted chip colours for category icons (always paired with the name, never colour alone). */
export const COLOR_CLASSES: Record<ColorKey, string> = {
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  teal: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  pink: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
  green: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  cyan: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
  slate: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  lime: 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300',
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
};

export const COLOR_SWATCH: Record<ColorKey, string> = {
  blue: 'bg-blue-500', orange: 'bg-orange-500', teal: 'bg-teal-500', amber: 'bg-amber-500', pink: 'bg-pink-500',
  green: 'bg-green-600', violet: 'bg-violet-500', red: 'bg-red-500', cyan: 'bg-cyan-500', slate: 'bg-slate-500',
  lime: 'bg-lime-500', indigo: 'bg-indigo-500',
};
