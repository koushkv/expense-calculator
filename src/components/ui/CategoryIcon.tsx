import type { Category } from '../../lib/types';
import { categoryColor, categoryIcon } from '../../lib/icons';

export function CategoryIcon({ category, size = 'md' }: { category?: Pick<Category, 'icon' | 'color'>; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = categoryIcon(category?.icon);
  const box = size === 'sm' ? 'h-7 w-7 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-[14px]' : 'h-10 w-10 rounded-xl';
  const icon = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center text-white ${box}`} style={{ background: categoryColor(category?.color) }} aria-hidden>
      <Icon className={icon} />
    </span>
  );
}
