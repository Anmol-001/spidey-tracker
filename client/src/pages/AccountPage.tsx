import React from 'react';
import { PageHeader } from '../components/ui/PageHeader';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../features/auth/hooks/useAuth';
import { ProfileForm } from '../features/auth/components/ProfileForm';
import { ROLE_LABELS } from '../features/auth/auth.types';

const ROLE_DESCRIPTIONS = {
  citizen:
    'You can report issues in your area, back other reports and follow them until they are fixed.',
  responder: 'You work on the issues assigned to you and add photos of the finished work.',
  admin: 'You verify reports, assign field officers and manage users.',
} as const;

export const AccountPage: React.FC = () => {
  const { user } = useAuth();

  // Rendered inside RequireAuth, so user is always present here
  if (!user) return null;

  const memberSince = new Date(user.createdAt).toLocaleDateString('en-IN', {
    dateStyle: 'long',
  });

  return (
    <div className="mx-auto w-full max-w-reading space-y-12 px-4 py-10 sm:px-6 sm:py-12">
      <section className="space-y-6">
        <PageHeader title="Your account" />
        <div className="flex items-start gap-4 border-y border-line py-6">
          <span
            aria-hidden="true"
            className="heading-display flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-2xl uppercase text-brand-800"
          >
            {user.username.slice(0, 1)}
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-lg font-semibold text-ink">{user.username}</p>
              <Badge variant={user.role === 'citizen' ? 'secondary' : 'primary'}>
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
            <p className="truncate text-ink-muted">{user.email}</p>
            <p className="pt-2 text-ink">{ROLE_DESCRIPTIONS[user.role]}</p>
            <p className="text-sm text-ink-faint">Member since {memberSince}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="profile-heading" className="space-y-6">
        <div className="space-y-1">
          <h2 id="profile-heading" className="heading-display text-3xl">
            Edit profile
          </h2>
          <p className="text-ink-muted">Change your name, email or password.</p>
        </div>
        <ProfileForm user={user} />
      </section>
    </div>
  );
};
