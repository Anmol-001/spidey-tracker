import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'error' | 'info' | 'success';
}

const STYLES = {
  error: { icon: AlertTriangle, box: 'bg-brick-tint text-brick', role: 'alert' },
  info: { icon: Info, box: 'bg-mist text-ink', role: 'status' },
  success: { icon: CheckCircle2, box: 'bg-brand-50 text-brand-800', role: 'status' },
} as const;

export const Alert: React.FC<AlertProps> = ({
  children,
  className,
  variant = 'error',
  ...props
}) => {
  const { icon: Icon, box, role } = STYLES[variant];

  return (
    <div
      role={role}
      className={cn('flex items-start gap-2.5 rounded-md px-3.5 py-3 text-sm', box, className)}
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
};
