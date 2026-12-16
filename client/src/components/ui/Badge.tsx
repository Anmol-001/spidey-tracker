import React from 'react';
import { cn } from '../../utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md';
}

/** A small rectangular plate, like a sign board: roles, account states and other short tags */
export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'secondary',
  size = 'md',
  ...props
}) => {
  const variants = {
    primary: 'bg-brand-100 text-brand-800',
    secondary: 'bg-mist text-ink-muted ring-1 ring-inset ring-line',
    success: 'bg-brand-600 text-white',
    warning: 'bg-kerb text-ink',
    danger: 'bg-brick-tint text-brick',
    info: 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200',
  };

  const sizes = {
    sm: 'h-5 px-1.5 text-xs',
    md: 'h-6 px-2 text-[0.8125rem]',
  };

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded font-semibold stretch-semicondensed',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
};
