import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { Spinner } from '../../../components/ui/Spinner';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import type { UserRole } from '../auth.types';

export interface RequireAuthProps {
  /** Roles allowed through; omit to allow any signed-in user */
  roles?: UserRole[];
}

/**
 * Layout route guard: renders child routes only for signed-in users with an allowed role.
 * The backend enforces the same rules; this only decides what to show.
 */
export const RequireAuth: React.FC<RequireAuthProps> = ({ roles }) => {
  const { user, status, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <Spinner label="Restoring session…" />;
  }

  if (status === 'error') {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="space-y-3 max-w-sm">
          <Alert>We couldn&apos;t load your account. The server may be unavailable.</Alert>
          <Button variant="secondary" size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <ShieldOff className="h-10 w-10 text-brand-700" aria-hidden="true" />
        <h1 className="font-heading font-bold text-2xl text-slate-900">Access denied</h1>
        <p className="text-sm text-slate-600">Your role doesn&apos;t have access to this page.</p>
      </div>
    );
  }

  return <Outlet />;
};
