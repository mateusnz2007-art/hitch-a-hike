import { type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'amber';

const variants: Record<Variant, string> = {
  primary:
    'bg-forest-600 text-white border-forest-600 hover:bg-forest-700 hover:border-forest-700 active:bg-forest-800 shadow-sm',
  secondary:
    'bg-white text-forest-700 border-forest-200 hover:bg-forest-50 hover:border-forest-300 active:bg-forest-100',
  danger:
    'bg-danger-600 text-white border-danger-600 hover:bg-danger-700 active:bg-danger-800 shadow-sm',
  amber:
    'bg-amber-500 text-white border-amber-500 hover:bg-amber-600 active:bg-amber-700 shadow-sm',
  ghost:
    'bg-transparent text-forest-700 border-transparent hover:bg-forest-50 active:bg-forest-100',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  children: ReactNode;
}

export default function Button({
  variant = 'secondary',
  children,
  className = '',
  ...rest
}: Props) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
