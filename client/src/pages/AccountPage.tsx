import React from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../features/auth/hooks/useAuth';
import { ProfileForm } from '../features/auth/components/ProfileForm';

const ROLE_DESCRIPTIONS = {
  citizen: 'You can report incidents and follow their progress.',
  responder: 'You handle incidents assigned to you.',
  admin: 'You manage users, assignments and the incident lifecycle.',
} as const;

export const AccountPage: React.FC = () => {
  const { user } = useAuth();

  // Rendered inside RequireAuth, so user is always present here
  if (!user) return null;

  const rows = [
    { label: 'Username', value: user.username },
    { label: 'Email', value: user.email },
    { label: 'Member since', value: new Date(user.createdAt).toLocaleDateString() },
  ];

  return (
    <div className="max-w-2xl w-full mx-auto px-4 py-10 space-y-6">
      <Card hoverEffect={false} className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-heading font-bold text-2xl text-white">Your account</h1>
          <Badge variant={user.role === 'citizen' ? 'secondary' : 'cyber'}>{user.role}</Badge>
        </div>
        <p className="text-sm text-slate-400">{ROLE_DESCRIPTIONS[user.role]}</p>
        <dl className="divide-y divide-dark-800 border-y border-dark-800">
          {rows.map((row) => (
            <div key={row.label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-slate-400">{row.label}</dt>
              <dd className="text-slate-100 font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card hoverEffect={false} className="space-y-4">
        <h2 className="font-heading font-semibold text-white">Edit profile</h2>
        <ProfileForm user={user} />
      </Card>
    </div>
  );
};
