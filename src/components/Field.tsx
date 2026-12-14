import { type SelectHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

const baseField =
  'w-full rounded-xl border border-forest-200 bg-white px-3.5 py-2.5 text-sm text-forest-900 transition-colors focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 placeholder:text-sage-400';

export function Select({
  label,
  className = '',
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-medium text-sage-600">{label}</span>}
      <select className={`${baseField} cursor-pointer ${className}`} {...rest} />
    </label>
  );
}

export function Field({
  label,
  hint,
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: ReactNode }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-medium text-sage-600">{label}</span>}
      <input className={`${baseField} ${className}`} {...rest} />
      {hint && <span className="mt-1 block text-xs text-sage-500">{hint}</span>}
    </label>
  );
}

export function Tag({ children, tone = 'forest' }: { children: ReactNode; tone?: 'forest' | 'amber' | 'sky' | 'danger' | 'sage' }) {
  const tones = {
    forest: 'bg-forest-100 text-forest-700',
    amber: 'bg-amber-100 text-amber-700',
    sky: 'bg-sky-100 text-sky-700',
    danger: 'bg-danger-100 text-danger-700',
    sage: 'bg-sage-100 text-sage-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}
