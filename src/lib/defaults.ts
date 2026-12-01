import type { AppData, Category, ColorKey, Settings } from './types';
import { guessCurrency } from './format';

// Seeded categories use fixed ids and timestamp 0, so two devices that start fresh
// and later sync never end up with duplicate default categories.
const seed = (id: string, name: string, icon: string, color: ColorKey): Category => ({ id, name, icon, color, createdAt: 0, updatedAt: 0 });

export const DEFAULT_CATEGORIES: Category[] = [
  seed('cat-materials', 'Materials', 'brick', 'orange'),
  seed('cat-labour', 'Labour', 'hardhat', 'blue'),
  seed('cat-plumbing', 'Plumbing', 'droplets', 'cyan'),
  seed('cat-electrical', 'Electrical', 'zap', 'amber'),
  seed('cat-painting', 'Painting', 'paint', 'pink'),
  seed('cat-flooring', 'Tiles & flooring', 'grid', 'teal'),
  seed('cat-carpentry', 'Woodwork', 'hammer', 'lime'),
  seed('cat-fixtures', 'Fittings', 'lamp', 'violet'),
  seed('cat-transport', 'Transport', 'truck', 'indigo'),
  seed('cat-misc', 'Other', 'shapes', 'slate'),
];

export const MISC_CATEGORY_ID = 'cat-misc';

export function defaultSettings(): Settings {
  return {
    projectName: 'Home Renovation',
    currency: guessCurrency(),
    updatedAt: 0,
  };
}

export function emptyData(): AppData {
  return {
    schema: 1,
    settings: defaultSettings(),
    expenses: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    rooms: [],
    vendors: [],
  };
}
