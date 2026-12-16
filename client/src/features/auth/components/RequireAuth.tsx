import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Spinner } from '../../../components/ui/Spinner';
import { Alert } from '../../../components/ui/Alert';
import { Button, buttonClass } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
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
      <div className="mx-auto w-full max-w-reading flex-1 px-4 py-16 sm:px-6">
        <div className="space-y-4">
          <Alert>We couldn&apos;t load your account. The server may be unavailable.</Alert>
          <Button variant="secondary" onClick={retry}>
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
      <div className="mx-auto w-full max-w-page flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <EmptyState
          icon={Lock}
          title="This page is for ward staff"
          action={
            <Link to="/incidents" className={buttonClass('secondary')}>
              Go to issues
            </Link>
          }
        >
          Your account doesn&apos;t have access to it. If you work for the ward, ask an admin to
          change your role.
        </EmptyState>
      </div>
    );
  }

  return <Outlet />;
};
