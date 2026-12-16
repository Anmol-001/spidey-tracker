import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, UserX } from 'lucide-react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { InlineSelect } from '../components/ui/Select';
import { Spinner } from '../components/ui/Spinner';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { getApiErrorMessage } from '../utils/apiError';
import { formatDay } from '../utils/formatters';
import { cn } from '../utils/cn';
import { useAuth } from '../features/auth/hooks/useAuth';
import { ROLE_LABELS, type UserRole } from '../features/auth/auth.types';
import { useUpdateUser, useUsers } from '../features/users/hooks/useUsers';
import type { UserFilters } from '../features/users/services/user.api';

const ROLES: readonly UserRole[] = ['citizen', 'responder', 'admin'];

export const AdminUsersPage: React.FC = () => {
  const { user: me } = useAuth();
  const [params, setParams] = useSearchParams();

  const role = ROLES.find((r) => r === params.get('role'));
  const isActive = (['true', 'false'] as const).find((v) => v === params.get('isActive'));
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1);
  const filters: UserFilters = { page, ...(role && { role }), ...(isActive && { isActive }) };

  const { data, isPending, isError, error, isFetching } = useUsers(filters);
  const updateUser = useUpdateUser();

  const setParam = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    });

  return (
    <div className="mx-auto w-full max-w-page space-y-8 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <PageHeader
        title="Users"
        description="Make residents field officers or admins, or deactivate accounts. Deactivation signs the user out immediately."
      />

      <div className="flex flex-wrap gap-2 border-b border-line pb-4">
        <InlineSelect
          label="Role"
          value={role ?? ''}
          active={!!role}
          onChange={(e) => setParam('role', e.target.value)}
        >
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </InlineSelect>
        <InlineSelect
          label="Status"
          value={isActive ?? ''}
          active={!!isActive}
          onChange={(e) => setParam('isActive', e.target.value)}
        >
          <option value="">Any</option>
          <option value="true">Active</option>
          <option value="false">Deactivated</option>
        </InlineSelect>
      </div>

      {updateUser.isError && <Alert>{getApiErrorMessage(updateUser.error)}</Alert>}

      {isPending ? (
        <Spinner label="Loading users…" />
      ) : isError ? (
        <Alert>{getApiErrorMessage(error)}</Alert>
      ) : data.items.length === 0 ? (
        <EmptyState icon={UserX} title="No users match these filters">
          Change the role or status above to see more accounts.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table
              className={cn(
                'w-full min-w-[34rem] text-[0.9375rem] transition-opacity',
                isFetching && 'opacity-60',
              )}
            >
              <thead className="text-left text-sm text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2.5 pr-4 font-medium">
                    User
                  </th>
                  {/* Hidden on phones so the role and status controls fit */}
                  <th scope="col" className="hidden py-2.5 pr-4 font-medium sm:table-cell">
                    Joined
                  </th>
                  <th scope="col" className="py-2.5 pr-4 font-medium">
                    Role
                  </th>
                  <th scope="col" className="py-2.5 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((u) => {
                  const isSelf = u.id === me?.id;
                  const busy = updateUser.isPending && updateUser.variables.id === u.id;
                  return (
                    <tr key={u.id} className={u.isActive ? undefined : 'text-ink-faint'}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mist text-sm font-semibold uppercase text-ink-muted"
                          >
                            {u.username.slice(0, 1)}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-ink">
                              {u.username}{' '}
                              {isSelf && <span className="font-normal text-ink-faint">(you)</span>}
                            </div>
                            <div className="truncate text-sm text-ink-muted">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap py-3 pr-4 text-sm text-ink-muted sm:table-cell">
                        {formatDay(u.createdAt)}
                      </td>
                      <td className="py-3 pr-4">
                        <label className="sr-only" htmlFor={`role-${u.id}`}>
                          Role for {u.username}
                        </label>
                        <div className="relative inline-flex">
                          <select
                            id={`role-${u.id}`}
                            value={u.role}
                            disabled={isSelf || busy}
                            title={isSelf ? 'You cannot change your own role' : undefined}
                            onChange={(e) =>
                              updateUser.mutate({
                                id: u.id,
                                changes: { role: e.target.value as UserRole },
                              })
                            }
                            className="h-8 cursor-pointer appearance-none rounded-md border border-line-strong bg-white pl-2.5 pr-8 text-sm font-medium text-ink hover:border-ink-muted disabled:cursor-not-allowed disabled:border-line disabled:bg-mist disabled:text-ink-muted"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                            aria-hidden="true"
                          />
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center justify-between gap-3">
                          <StatusIndicator
                            status={u.isActive ? 'online' : 'offline'}
                            label={u.isActive ? 'Active' : 'Deactivated'}
                          />
                          {!isSelf && (
                            <Button
                              size="sm"
                              variant={u.isActive ? 'ghost' : 'secondary'}
                              isLoading={busy}
                              onClick={() =>
                                updateUser.mutate({
                                  id: u.id,
                                  changes: { isActive: !u.isActive },
                                })
                              }
                            >
                              {u.isActive ? 'Deactivate' : 'Reactivate'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            pagination={data.pagination}
            onPageChange={(next) => setParam('page', String(next))}
            noun={['user', 'users']}
          />
        </div>
      )}
    </div>
  );
};
