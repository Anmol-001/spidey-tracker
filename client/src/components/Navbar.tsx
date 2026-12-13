import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  Shield,
  Radio,
  LogIn,
  LogOut,
  Siren,
  User,
  Users,
} from 'lucide-react';
import { Badge } from './ui/Badge';
import { useHealthStatus } from '../features/health/hooks/useHealthStatus';
import { StatusIndicator } from './ui/StatusIndicator';
import { useAuth, useLogout } from '../features/auth/hooks/useAuth';

const NAV_LINK =
  'flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white px-2 sm:px-3 py-2 rounded-lg hover:bg-dark-800 transition-colors';
// Icon-only on phones; the label stays available to screen readers
const NAV_LABEL = 'sr-only sm:not-sr-only';

export const Navbar: React.FC = () => {
  const { data: health, isLoading, isError } = useHealthStatus();
  const { user } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = async () => {
    // Wait for the server to revoke the session before a new sign-in can start
    await logout();
    navigate('/login');
  };

  const getSystemStatus = () => {
    if (isLoading) return { status: 'loading' as const, label: 'Connecting Telemetry...' };
    if (isError || !health?.success) return { status: 'offline' as const, label: 'Grid Offline' };
    return { status: 'online' as const, label: 'Grid Online (v1.0)' };
  };

  const sysStatus = getSystemStatus();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-dark-700/80 bg-dark-950/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group" aria-label="Spidey Tracker home">
          <div className="h-10 w-10 rounded-xl bg-spider-500/10 border border-spider-500/30 flex items-center justify-center text-spider-500 group-hover:scale-105 group-hover:border-spider-500/60 transition-all duration-300 shadow-[0_0_15px_rgba(255,42,95,0.2)]">
            <Shield className="h-5 w-5" />
          </div>
          <div className="hidden sm:flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-heading font-extrabold text-lg text-white tracking-wide">
                SPIDEY<span className="text-spider-500">TRACKER</span>
              </span>
              <Badge variant="cyber" size="sm">
                BETA
              </Badge>
            </div>
            <span className="text-[10px] font-mono text-slate-400 -mt-1 tracking-wider uppercase">
              Incident & Sighting Network
            </span>
          </div>
        </Link>

        {/* Navigation Actions & Live Health Telemetry */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden lg:flex items-center gap-1 bg-dark-900/90 border border-dark-700/80 rounded-lg px-3 py-1.5">
            <Radio className="h-3.5 w-3.5 text-web-400 animate-pulse" />
            <StatusIndicator status={sysStatus.status} label={sysStatus.label} />
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <>
                <Link to="/incidents" className={NAV_LINK}>
                  <Siren className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-spider-400" aria-hidden="true" />
                  <span className={NAV_LABEL}>Incidents</span>
                </Link>
                {user.role !== 'citizen' && (
                  <Link to="/dashboard" className={NAV_LINK}>
                    <LayoutDashboard
                      className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-spider-400"
                      aria-hidden="true"
                    />
                    <span className={NAV_LABEL}>Dashboard</span>
                  </Link>
                )}
                {user.role === 'admin' && (
                  <>
                    <Link to="/admin/users" className={NAV_LINK}>
                      <Users
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-spider-400"
                        aria-hidden="true"
                      />
                      <span className={NAV_LABEL}>Users</span>
                    </Link>
                    <Link to="/admin/system" className={NAV_LINK}>
                      <Activity
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-spider-400"
                        aria-hidden="true"
                      />
                      <span className={NAV_LABEL}>System</span>
                    </Link>
                  </>
                )}
                <Link to="/account" className={NAV_LINK}>
                  <User className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-spider-400" aria-hidden="true" />
                  <span className={NAV_LABEL}>{user.username}</span>
                  <Badge variant="secondary" size="sm" className="hidden lg:inline-flex">
                    {user.role}
                  </Badge>
                </Link>
                <button type="button" onClick={() => void handleLogout()} className={NAV_LINK}>
                  <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  <span className={NAV_LABEL}>Sign out</span>
                </button>
              </>
            ) : (
              <Link to="/login" className={NAV_LINK}>
                <LogIn className="h-3.5 w-3.5 text-spider-400" aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};
