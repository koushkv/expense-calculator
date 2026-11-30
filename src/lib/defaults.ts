import type { AppData, Category, ColorKey, Room, Settings } from './types';
import { guessCurrency } from './format';

// Seeded records use fixed ids and timestamp 0, so two devices that start fresh
// and later sync never end up with duplicate default categories or rooms.
const seed = <T extends object>(id: string, rest: T) => ({ id, createdAt: 0, updatedAt: 0, ...rest });

export const DEFAULT_CATEGORIES: Category[] = [
  seed('cat-materials', { name: 'Building materials', icon: 'brick', color: 'orange' as ColorKey }),
  seed('cat-labour', { name: 'Labour & contractor', icon: 'hardhat', color: 'blue' as ColorKey }),
  seed('cat-plumbing', { name: 'Plumbing', icon: 'droplets', color: 'cyan' as ColorKey }),
  seed('cat-electrical', { name: 'Electrical', icon: 'zap', color: 'amber' as ColorKey }),
  seed('cat-painting', { name: 'Painting', icon: 'paint', color: 'pink' as ColorKey }),
  seed('cat-flooring', { name: 'Flooring & tiles', icon: 'grid', color: 'teal' as ColorKey }),
  seed('cat-carpentry', { name: 'Carpentry & woodwork', icon: 'hammer', color: 'lime' as ColorKey }),
  seed('cat-fixtures', { name: 'Fixtures & fittings', icon: 'lamp', color: 'violet' as ColorKey }),
  seed('cat-appliances', { name: 'Appliances', icon: 'fridge', color: 'indigo' as ColorKey }),
  seed('cat-furniture', { name: 'Furniture & decor', icon: 'sofa', color: 'green' as ColorKey }),
  seed('cat-transport', { name: 'Transport & delivery', icon: 'truck', color: 'slate' as ColorKey }),
  seed('cat-permits', { name: 'Permits & fees', icon: 'stamp', color: 'red' as ColorKey }),
  seed('cat-design', { name: 'Design & consultancy', icon: 'ruler', color: 'violet' as ColorKey }),
  seed('cat-cleaning', { name: 'Cleaning & debris', icon: 'trash', color: 'slate' as ColorKey }),
  seed('cat-misc', { name: 'Miscellaneous', icon: 'shapes', color: 'slate' as ColorKey }),
];

export const DEFAULT_ROOMS: Room[] = [
  seed('room-whole', { name: 'Whole house' }),
  seed('room-kitchen', { name: 'Kitchen' }),
  seed('room-living', { name: 'Living room' }),
  seed('room-dining', { name: 'Dining' }),
  seed('room-master', { name: 'Master bedroom' }),
  seed('room-bedroom', { name: 'Bedroom' }),
  seed('room-bathroom', { name: 'Bathroom' }),
  seed('room-balcony', { name: 'Balcony' }),
  seed('room-exterior', { name: 'Exterior' }),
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
    rooms: DEFAULT_ROOMS.map((r) => ({ ...r })),
    vendors: [],
  };
}

export const UNITS = ['nos', 'bags', 'kg', 'tonne', 'sq ft', 'sq m', 'rft', 'm', 'litre', 'box', 'set', 'trip', 'day', 'hour', 'load'];

export const VENDOR_ROLES = [
  'Contractor',
  'Mason',
  'Plumber',
  'Electrician',
  'Carpenter',
  'Painter',
  'Tile worker',
  'Hardware shop',
  'Supplier',
  'Architect / Designer',
  'Helper / Labour',
  'Transport',
  'Other',
];
