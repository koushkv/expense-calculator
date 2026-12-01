/**
 * Category templates picked from the project's name, e.g. "Priya's Wedding" → Venue, Catering, Decoration…
 * Template categories have fixed ids, so two devices applying the same template never create duplicates.
 * Categories shared with the renovation defaults reuse those ids.
 */
import type { ColorKey } from './types';
import { DEFAULT_CATEGORIES, MISC_CATEGORY_ID } from './defaults';

export interface TemplateCategory {
  id: string;
  name: string;
  icon: string;
  color: ColorKey;
}

export interface CategoryTemplate {
  id: string;
  /** Shown to the user: "Categories for a wedding". */
  label: string;
  match: RegExp;
  categories: TemplateCategory[];
}

const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const def = (id: string): TemplateCategory => {
  const c = DEFAULT_CATEGORIES.find((x) => x.id === id)!;
  return { id: c.id, name: c.name, icon: c.icon, color: c.color };
};
const OTHER = def(MISC_CATEGORY_ID);

function template(id: string, label: string, match: RegExp, list: (TemplateCategory | [string, string, ColorKey])[]): CategoryTemplate {
  const categories = list.map((c) => (Array.isArray(c) ? { id: `tpl-${id}-${slug(c[0])}`, name: c[0], icon: c[1], color: c[2] } : c));
  return { id, label, match, categories: [...categories, OTHER] };
}

const RENOVATION = template('renovation', 'a renovation', /\b(renov|repair|remodel|refurb|restor|makeover|improvement|kitchen|bathroom|repaint|fix)/i, [
  ...DEFAULT_CATEGORIES.filter((c) => c.id !== MISC_CATEGORY_ID).map((c) => def(c.id)),
]);

export const TEMPLATES: CategoryTemplate[] = [
  template('construction', 'building a house', /\b(construct|build|new (house|home)|villa|bungalow|duplex|plot|foundation)/i, [
    ['Land & approvals', 'stamp', 'red'],
    ['Architect & design', 'ruler', 'indigo'],
    ['Cement & sand', 'brick', 'orange'],
    ['Steel', 'fence', 'slate'],
    ['Bricks & blocks', 'package', 'amber'],
    def('cat-labour'),
    def('cat-plumbing'),
    def('cat-electrical'),
    def('cat-flooring'),
    ['Doors & windows', 'door', 'lime'],
    def('cat-painting'),
    def('cat-transport'),
  ]),
  RENOVATION,
  template('interior', 'interiors', /\b(interior|furnish|furniture|decor)/i, [
    ['Furniture', 'sofa', 'green'],
    ['Modular kitchen', 'kitchen', 'red'],
    ['Wardrobes', 'hammer', 'lime'],
    ['Lighting', 'lamp', 'violet'],
    ['Curtains & blinds', 'blinds', 'teal'],
    ['Decor', 'flower', 'pink'],
    ['Appliances', 'fridge', 'indigo'],
    def('cat-painting'),
    def('cat-labour'),
    def('cat-transport'),
  ]),
  template('wedding', 'a wedding', /\b(wedding|marriage|shaadi|shadi|engagement|reception|nikah|kalyan|vivah|bride|groom)/i, [
    ['Venue', 'building', 'indigo'],
    ['Catering', 'food', 'orange'],
    ['Decoration', 'flower', 'pink'],
    ['Clothes', 'clothes', 'violet'],
    ['Jewellery', 'jewel', 'amber'],
    ['Photography', 'camera', 'blue'],
    ['Music & entertainment', 'music', 'teal'],
    ['Invitations', 'mail', 'cyan'],
    ['Gifts', 'gift', 'red'],
    ['Travel & stay', 'travel', 'lime'],
    ['Rituals & priest', 'sparkles', 'green'],
  ]),
  template('event', 'an event', /\b(party|birthday|function|event|anniversary|pooja|puja|housewarming|griha|ceremony|festival|celebrat|diwali|christmas|eid|naming|upanayan|reunion)/i, [
    ['Venue', 'building', 'indigo'],
    ['Food & drinks', 'food', 'orange'],
    ['Decoration', 'flower', 'pink'],
    ['Cake & sweets', 'cake', 'red'],
    ['Gifts', 'gift', 'violet'],
    ['Entertainment', 'music', 'teal'],
    ['Photography', 'camera', 'blue'],
    ['Clothes', 'clothes', 'lime'],
    ['Pooja & priest', 'sparkles', 'amber'],
  ]),
  template('trip', 'a trip', /\b(trip|travel|vacation|holiday|tour|journey|yatra|pilgrim|honeymoon|visit|abroad)/i, [
    ['Tickets & flights', 'travel', 'blue'],
    ['Stay', 'stay', 'indigo'],
    ['Food', 'food', 'orange'],
    ['Local transport', 'car', 'teal'],
    ['Sightseeing', 'ticket', 'violet'],
    ['Shopping', 'shopping', 'pink'],
  ]),
  template('vehicle', 'a vehicle', /\b(car\b|cars\b|bike|vehicle|scooter|motorcycle|truck|auto\b)/i, [
    ['Fuel', 'fuel', 'orange'],
    ['Service & repairs', 'wrench', 'blue'],
    ['Insurance', 'shield', 'green'],
    ['Parts & tyres', 'package', 'teal'],
    ['EMI', 'bank', 'indigo'],
    ['Parking & tolls', 'ticket', 'violet'],
  ]),
  template('medical', 'medical costs', /\b(medical|hospital|health|surgery|treatment|delivery|pregnan|operation|therapy|dental|illness)/i, [
    ['Hospital', 'medical', 'red'],
    ['Doctor fees', 'people', 'blue'],
    ['Medicines', 'pill', 'green'],
    ['Tests & scans', 'lab', 'violet'],
    ['Travel', 'car', 'teal'],
    ['Food', 'food', 'orange'],
    ['Insurance', 'shield', 'indigo'],
  ]),
  template('baby', 'a new baby', /\b(baby|newborn|infant)/i, [
    ['Hospital', 'medical', 'red'],
    ['Clothes', 'clothes', 'pink'],
    ['Diapers & care', 'baby', 'cyan'],
    ['Toys', 'gift', 'violet'],
    ['Medicines', 'pill', 'green'],
    ['Food', 'food', 'orange'],
  ]),
  template('education', 'education', /\b(school|college|education|stud|admission|course|tuition|university|exam|kids|children)/i, [
    ['Fees', 'school', 'blue'],
    ['Books & stationery', 'book', 'orange'],
    ['Uniform & clothes', 'clothes', 'violet'],
    ['Transport', 'bus', 'teal'],
    ['Tuition & classes', 'people', 'green'],
    ['Devices', 'laptop', 'indigo'],
  ]),
  template('business', 'a business', /\b(business|shop|store|office|startup|company|cafe|café|restaurant|clinic|firm|boutique|salon)/i, [
    ['Rent', 'home', 'indigo'],
    ['Stock', 'package', 'orange'],
    ['Salaries', 'people', 'blue'],
    ['Bills & utilities', 'zap', 'amber'],
    ['Marketing', 'megaphone', 'pink'],
    ['Equipment', 'laptop', 'teal'],
    ['Travel', 'car', 'green'],
    ['Taxes & fees', 'stamp', 'red'],
  ]),
  template('garden', 'a garden', /\b(garden|landscap|farm|lawn|plants?\b|nursery)/i, [
    ['Plants & seeds', 'plant', 'green'],
    ['Soil & manure', 'shovel', 'orange'],
    ['Pots & tools', 'drill', 'teal'],
    ['Water & irrigation', 'droplets', 'cyan'],
    def('cat-labour'),
    def('cat-transport'),
  ]),
  template('household', 'household expenses', /\b(household|monthly|home expense|house expense|family|daily|living|personal|budget|expenses|grocer)/i, [
    ['Groceries', 'cart', 'green'],
    ['Rent', 'home', 'indigo'],
    ['Electricity & water', 'zap', 'amber'],
    ['Phone & internet', 'wifi', 'cyan'],
    ['Transport & fuel', 'fuel', 'orange'],
    ['Medical', 'pill', 'red'],
    ['Education', 'school', 'blue'],
    ['Eating out', 'food', 'pink'],
    ['Shopping', 'shopping', 'violet'],
    ['Help & services', 'people', 'teal'],
    ['EMI & loans', 'bank', 'slate'],
  ]),
];

export const GENERAL_TEMPLATE = template('general', 'general expenses', /$^/, [
  ['Purchases', 'shopping', 'blue'],
  ['Services', 'wrench', 'orange'],
  def('cat-labour'),
  def('cat-transport'),
  ['Food', 'food', 'pink'],
  ['Bills & fees', 'receipt', 'green'],
]);

/** The template that fits a project name best (renovation for an empty name, general if nothing matches). */
export function templateFor(projectName: string): CategoryTemplate {
  const name = projectName.trim();
  if (!name) return RENOVATION;
  return TEMPLATES.find((t) => t.match.test(name)) ?? GENERAL_TEMPLATE;
}
