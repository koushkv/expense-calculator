import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'tinted' | 'plain' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,opacity,transform] select-none active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap';
const variants: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  tinted: 'bg-brand-soft text-brand-ink hover:brightness-[0.97] dark:hover:brightness-125',
  plain: 'text-brand-ink hover:bg-hover',
  danger: 'bg-bad-soft text-bad hover:brightness-[0.97] dark:hover:brightness-125',
};
const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-[15px]',
  md: 'h-12 px-5 text-[17px]',
  lg: 'h-14 px-6 text-[17px]',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'tinted', size = 'md', icon, block, className = '', children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={`${base} ${variants[variant]} ${sizes[size]} ${block ? 'w-full' : ''} ${className}`} {...rest}>
      {icon}
      {children}
    </button>
  );
});

export function IconButton({ label, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-hover hover:text-ink ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
