import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'error' | 'info';
}

export const Alert: React.FC<AlertProps> = ({
  children,
  className,
  variant = 'error',
  ...props
}) => {
  const Icon = variant === 'error' ? AlertTriangle : Info;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 p-3 rounded-lg border text-xs',
        variant === 'error'
          ? 'bg-red-50 border-red-200 text-red-800'
          : 'bg-sky-50 border-sky-200 text-sky-800',
        className,
      )}
      {...props}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
};
