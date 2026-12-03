import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '../../../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';

/**
 * Layout route for sign-in / sign-up screens: signed-in users are sent on to where they were headed.
 */
export const GuestOnly: React.FC = () => {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <Spinner label="Signing in…" />;
  }

  if (status === 'authenticated') {
    const from: unknown = (location.state as { from?: unknown } | null)?.from;
    // Only follow in-app paths ("//host" would be protocol-relative)
    const target = typeof from === 'string' && /^\/(?!\/)/.test(from) ? from : '/incidents';
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
};
