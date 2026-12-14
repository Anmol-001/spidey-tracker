import React from 'react';
import { cn } from '../utils/cn';

export interface LogoProps {
  className?: string;
}

/** CivicPulse mark: a map pin carrying a pulse line (same artwork as the favicon) */
export const LogoMark: React.FC<LogoProps> = ({ className }) => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn('h-9 w-9', className)}>
    <rect width="32" height="32" rx="8" fill="#147a70" />
    <path
      d="M16 6.5c-4.1 0-7.4 3.2-7.4 7.2 0 5.4 7.4 11.8 7.4 11.8s7.4-6.4 7.4-11.8c0-4-3.3-7.2-7.4-7.2z"
      fill="#fff"
    />
    <path
      d="M10.6 14h2.6l1.5-3 2.4 6 1.6-3h2.7"
      stroke="#147a70"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** "CivicPulse" wordmark */
export const Wordmark: React.FC<LogoProps> = ({ className }) => (
  <span className={cn('font-heading font-bold tracking-tight text-slate-900', className)}>
    Civic<span className="text-brand-600">Pulse</span>
  </span>
);
