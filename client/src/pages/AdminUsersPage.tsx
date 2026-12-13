import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { Select } from '../components/ui/Select';
import { Spinner } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';
import { getApiErrorMessage } from '../utils/apiError';
import { formatTimestamp } from '../utils/formatters';
import { useAuth } from '../features/auth/hooks/useAuth';
import type { UserRole } from '../features/auth/auth.types';
import { useUpdateUser, useUsers } from '../features/users/hooks/useUsers';
import type { UserFilters } from '../features/users/services/user.api';

const ROLES: readonly UserRole[] = ['citizen', 'responder', 'admin'];
const ROLE_LABELS: Record<UserRole, string> = {
  citizen: 'Citizen',
  responder: 'Responder',
  admin: 'Admin',
};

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
    <div className="max-w-5xl w-full mx-auto px-4 py-10 space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading font-bold text-2xl text-white">Users</h1>
        <p className="text-sm text-slate-400">
          Grant responder or admin roles and deactivate accounts. Deactivation signs the user out
          immediately.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Select label="Role" value={role ?? ''} onChange={(e) => setParam('role', e.target.value)}>
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
        <Select
          label="Status"
          value={isActive ?? ''}
          onChange={(e) => setParam('isActive', e.target.value)}
        >
          <option value="">Any</option>
          <option value="true">Active</option>
          <option value="false">Deactivated</option>
        </Select>
      </div>

      {updateUser.isError && <Alert>{getApiErrorMessage(updateUser.error)}</Alert>}

      {isPending ? (
        <Spinner label="Loading users…" />
      ) : isError ? (
        <Alert>{getApiErrorMessage(error)}</Alert>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-slate-400 py-10 text-center">No users match these filters.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-dark-700">
            <table className={isFetching ? 'w-full text-sm opacity-60' : 'w-full text-sm'}>
              <thead className="bg-dark-900 text-left text-xs text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    User
                  </th>
                  {/* Hidden on phones so the role and status controls fit without scrolling */}
                  <th scope="col" className="hidden sm:table-cell px-4 py-3 font-medium">
                    Joined
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-800">
                {data.items.map((u) => {
                  const isSelf = u.id === me?.id;
                  const busy = updateUser.isPending && updateUser.variables.id === u.id;
                  return (
                    <tr key={u.id} className="bg-dark-950/40">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-100">
                          {u.username} {isSelf && <span className="text-slate-500">(you)</span>}
                        </div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="hidden sm:table-cell px-4 py-3 text-slate-400">
                        {formatTimestamp(u.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <label className="sr-only" htmlFor={`role-${u.id}`}>
                          Role for {u.username}
                        </label>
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
                          className="rounded-lg bg-dark-950/80 border border-dark-700 px-2 py-1 text-sm text-slate-100 disabled:opacity-50"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge variant={u.isActive ? 'success' : 'danger'} size="sm">
                            {u.isActive ? 'Active' : 'Deactivated'}
                          </Badge>
                          {!isSelf && (
                            <Button
                              size="sm"
                              variant="ghost"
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
          />
        </>
      )}
    </div>
  );
};
