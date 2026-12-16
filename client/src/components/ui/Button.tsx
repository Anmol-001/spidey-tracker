import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

const baseStyles =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md font-semibold transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50';

const variants = {
  // The one thing to do on a screen
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800',
  // Everything else you can do
  secondary: 'border border-line-strong bg-white text-ink hover:bg-mist active:bg-line',
  // A secondary action that belongs to the ward's work (e.g. "Me too", after photos)
  outline: 'border border-brand-600 bg-white text-brand-700 hover:bg-brand-50 active:bg-brand-100',
  ghost: 'text-ink-muted hover:bg-mist hover:text-ink active:bg-line',
  danger: 'border border-brick/40 bg-white text-brick hover:bg-brick-tint active:bg-brick/15',
};

const sizes = {
  sm: 'h-8 gap-1.5 px-3 text-sm',
  md: 'h-10 gap-2 px-4 text-[0.9375rem]',
  lg: 'h-12 gap-2 px-5 text-base',
};

/** Button styling for elements that are not <button>, e.g. a router <Link> (never nest a button in a link) */
export const buttonClass = (
  variant: NonNullable<ButtonProps['variant']> = 'primary',
  size: NonNullable<ButtonProps['size']> = 'md',
  className?: string,
): string => cn(baseStyles, variants[variant], sizes[size], className);

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={buttonClass(variant, size, className)}
    disabled={disabled || isLoading}
    aria-busy={isLoading || undefined}
    {...props}
  >
    {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
    {children}
  </button>
);
