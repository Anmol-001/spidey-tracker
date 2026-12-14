import React from 'react';
import { cn } from '../../utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  hoverEffect = true,
  ...props
}) => {
  return (
    <div
      className={cn('surface-card rounded-xl p-6', hoverEffect && 'surface-card-hover', className)}
      {...props}
    >
      {children}
    </div>
  );
};
