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
          ? 'bg-red-500/10 border-red-500/30 text-red-300'
          : 'bg-web-500/10 border-web-500/30 text-web-300',
        className,
      )}
      {...props}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
};
