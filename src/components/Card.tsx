import { type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  className?: string;
}

export default function Card({ children, className = '' }: Props) {
  return (
    <div
      className={`rounded-2xl border border-forest-100 bg-white shadow-card ${className}`}
    >
      {children}
    </div>
  );
}
