import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronDown, LogOut, Menu, Plus, User, X } from 'lucide-react';
import { LogoMark, Wordmark } from './Logo';
import { buttonClass } from './ui/Button';
import { cn } from '../utils/cn';
import { getSystemState, useHealthStatus } from '../features/health/hooks/useHealthStatus';
import { useAuth, useLogout } from '../features/auth/hooks/useAuth';
import { ROLE_LABELS, type AuthUser } from '../features/auth/auth.types';

interface NavItem {
  to: string;
  label: string;
}

/** Sections this user can open: staff get the dashboard, admins the admin pages */
function navItems(user: AuthUser): NavItem[] {
  return [
    { to: '/incidents', label: 'Issues' },
    ...(user.role !== 'citizen' ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
    ...(user.role === 'admin'
      ? [
          { to: '/admin/users', label: 'Users' },
          { to: '/admin/system', label: 'System' },
        ]
      : []),
  ];
}

/** Closes a popover on Escape, on a click outside it, and when the route changes */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  const { pathname } = useLocation();
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    closeRef.current();
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, ref]);
}

const Avatar: React.FC<{ name: string; className?: string }> = ({ name, className }) => (
  <span
    aria-hidden="true"
    className={cn(
      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold uppercase text-brand-800',
      className,
    )}
  >
    {name.slice(0, 1)}
  </span>
);

/** The signed-in user's name, opening a menu with their account and sign-out */
const AccountMenu: React.FC<{ user: AuthUser; onSignOut: () => void }> = ({ user, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useDismiss(open, () => setOpen(false), ref);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2 rounded-md pl-1 pr-2 text-sm font-semibold text-ink hover:bg-mist"
      >
        <Avatar name={user.username} />
        <span className="max-w-[9rem] truncate">{user.username}</span>
        <span className="sr-only">, account menu</span>
        <ChevronDown
          className={cn('h-4 w-4 text-ink-muted transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-2 w-64 animate-rise-in rounded-lg bg-white p-1.5 shadow-[0_10px_30px_rgba(23,48,44,0.16)] ring-1 ring-ink/10"
        >
          <div className="px-3 pb-3 pt-2">
            <p className="truncate font-semibold text-ink">{user.username}</p>
            <p className="truncate text-sm text-ink-muted">{user.email}</p>
            <p className="mt-1.5 text-sm text-ink-faint">{ROLE_LABELS[user.role]}</p>
          </div>
          <div className="border-t border-line pt-1.5">
            <Link
              to="/account"
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-mist"
            >
              <User className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              Your account
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium text-ink hover:bg-mist"
            >
              <LogOut className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const DESKTOP_LINK =
  'relative flex h-16 items-center px-1 text-[0.9375rem] font-medium text-ink-muted transition-colors hover:text-ink aria-[current=page]:text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-transparent aria-[current=page]:after:bg-brand-600';

const MOBILE_LINK =
  'flex items-center rounded-md px-3 py-2.5 text-base font-medium text-ink hover:bg-mist aria-[current=page]:bg-mist aria-[current=page]:text-brand-800';

/** Says so only when something is wrong: a working service needs no announcement */
const ServiceBanner: React.FC = () => {
  const state = getSystemState(useHealthStatus());
  if (state !== 'degraded' && state !== 'offline') return null;

  return (
    <div role="status" className="bg-ink text-white">
      <p className="mx-auto flex max-w-page items-start gap-2.5 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-kerb" aria-hidden="true" />
        {state === 'degraded'
          ? 'CivicPulse can’t reach its database right now. Issues may not load or save until it’s back.'
          : 'CivicPulse can’t reach its server. Check your connection; changes won’t be saved until it’s back.'}
      </p>
    </div>
  );
};

export const Navbar: React.FC = () => {
  const { user, status } = useAuth();
  const { pathname } = useLocation();
  const logout = useLogout();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuId = useId();
  useDismiss(menuOpen, () => setMenuOpen(false), headerRef);

  const handleLogout = async () => {
    setMenuOpen(false);
    // Wait for the server to revoke the session before a new sign-in can start
    await logout();
    navigate('/login');
  };

  const items = user ? navItems(user) : [];

  return (
    <header ref={headerRef} className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur">
      <div className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-page items-center gap-8 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded-md"
            aria-label="CivicPulse home"
          >
            <LogoMark />
            <Wordmark />
          </Link>

          {user && (
            <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} className={DESKTOP_LINK}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <>
                <Link
                  to="/incidents/new"
                  className={buttonClass('primary', 'md', 'hidden lg:inline-flex')}
                >
                  <Plus className="-ml-1 h-4 w-4" aria-hidden="true" />
                  Report an issue
                </Link>
                <div className="hidden lg:block">
                  <AccountMenu user={user} onSignOut={() => void handleLogout()} />
                </div>
                {/* Phones and tablets: report button and a menu */}
                <Link
                  to="/incidents/new"
                  aria-label="Report an issue"
                  className={buttonClass('primary', 'md', 'w-10 px-0 lg:hidden')}
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  aria-expanded={menuOpen}
                  aria-controls={menuId}
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex h-10 w-10 items-center justify-center rounded-md text-ink hover:bg-mist lg:hidden"
                >
                  {menuOpen ? (
                    <X className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span className="sr-only">Menu</span>
                </button>
              </>
            ) : status === 'loading' ? null : (
              <>
                {pathname !== '/login' && (
                  <Link to="/login" className={buttonClass('ghost', 'md', 'text-ink')}>
                    Sign in
                  </Link>
                )}
                {pathname !== '/register' && (
                  <Link
                    to="/register"
                    className={buttonClass(
                      pathname === '/login' ? 'secondary' : 'primary',
                      'md',
                      pathname === '/login' ? undefined : 'hidden sm:inline-flex',
                    )}
                  >
                    Create account
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {user && menuOpen && (
        <div id={menuId} className="border-b border-line bg-white lg:hidden">
          <nav aria-label="Main" className="mx-auto max-w-page space-y-1 px-4 py-3 sm:px-6">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} className={MOBILE_LINK}>
                {item.label}
              </NavLink>
            ))}
            <NavLink to="/account" className={MOBILE_LINK}>
              Your account
            </NavLink>
          </nav>
          <div className="mx-auto flex max-w-page items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={user.username} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user.username}</p>
                <p className="text-sm text-ink-faint">{ROLE_LABELS[user.role]}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className={buttonClass('secondary', 'sm')}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}

      <ServiceBanner />
    </header>
  );
};
