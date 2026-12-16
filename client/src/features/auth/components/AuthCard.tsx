import React from 'react';

export interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

/**
 * Narrow centred column shared by the sign-in and registration screens
 */
export const AuthCard: React.FC<AuthCardProps> = ({ title, subtitle, children, footer }) => (
  <div className="flex-1 px-4 py-14 sm:py-24">
    <div className="mx-auto w-full max-w-[25rem] space-y-8">
      <div className="space-y-2">
        <h1 className="heading-display text-4xl">{title}</h1>
        <p className="text-ink-muted">{subtitle}</p>
      </div>
      {children}
      <p className="border-t border-line pt-6 text-sm text-ink-muted">{footer}</p>
    </div>
  </div>
);
