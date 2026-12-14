import React from 'react';
import { Card } from '../../../components/ui/Card';

export interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

/**
 * Centered card shell shared by the login and registration screens
 */
export const AuthCard: React.FC<AuthCardProps> = ({ title, subtitle, children, footer }) => (
  <div className="flex-1 flex items-center justify-center px-4 py-12">
    <Card hoverEffect={false} className="w-full max-w-md space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading font-bold text-2xl text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{subtitle}</p>
      </div>
      {children}
      <p className="text-xs text-slate-600 text-center">{footer}</p>
    </Card>
  </div>
);
