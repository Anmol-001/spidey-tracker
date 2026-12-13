import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, LayoutDashboard, ListChecks, LogIn, LogOut, User, Users } from 'lucide-react';
import { Badge } from './ui/Badge';
import { LogoMark, Wordmark } from './Logo';
import { getSystemState, useHealthStatus } from '../features/health/hooks/useHealthStatus';
import { StatusIndicator } from './ui/StatusIndicator';
import { useAuth, useLogout } from '../features/auth/hooks/useAuth';
import { ROLE_LABELS } from '../features/auth/auth.types';

const NAV_LINK =
  'flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 px-2 sm:px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors';
const NAV_ICON = 'h-4 w-4 text-brand-600';
// Icon-only on phones; the label stays available to screen readers
const NAV_LABEL = 'sr-only sm:not-sr-only';

export const Navbar: React.FC = () => {
  const systemState = getSystemState(useHealthStatus());
  const { user } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = async () => {
    // Wait for the server to revoke the session before a new sign-in can start
    await logout();
    navigate('/login');
  };

  const statusLabel = {
    loading: 'Connecting…',
    online: 'All systems normal',
    degraded: 'Degraded: database offline',
    offline: 'Service offline',
  }[systemState];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5" aria-label="CivicPulse home">
          <LogoMark />
          <div className="hidden sm:flex flex-col leading-tight">
            <Wordmark className="text-lg" />
            <span className="text-[11px] text-slate-500">Civic issues, tracked to done</span>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden lg:flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
            <StatusIndicator status={systemState} label={statusLabel} />
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <>
                <Link to="/incidents" className={NAV_LINK}>
                  <ListChecks className={NAV_ICON} aria-hidden="true" />
                  <span className={NAV_LABEL}>Issues</span>
                </Link>
                {user.role !== 'citizen' && (
                  <Link to="/dashboard" className={NAV_LINK}>
                    <LayoutDashboard className={NAV_ICON} aria-hidden="true" />
                    <span className={NAV_LABEL}>Dashboard</span>
                  </Link>
                )}
                {user.role === 'admin' && (
                  <>
                    <Link to="/admin/users" className={NAV_LINK}>
                      <Users className={NAV_ICON} aria-hidden="true" />
                      <span className={NAV_LABEL}>Users</span>
                    </Link>
                    <Link to="/admin/system" className={NAV_LINK}>
                      <Activity className={NAV_ICON} aria-hidden="true" />
                      <span className={NAV_LABEL}>System</span>
                    </Link>
                  </>
                )}
                <Link to="/account" className={NAV_LINK}>
                  <User className={NAV_ICON} aria-hidden="true" />
                  <span className={NAV_LABEL}>{user.username}</span>
                  <Badge variant="secondary" size="sm" className="hidden lg:inline-flex">
                    {ROLE_LABELS[user.role]}
                  </Badge>
                </Link>
                <button type="button" onClick={() => void handleLogout()} className={NAV_LINK}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className={NAV_LABEL}>Sign out</span>
                </button>
              </>
            ) : (
              <Link to="/login" className={NAV_LINK}>
                <LogIn className={NAV_ICON} aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};
