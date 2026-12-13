import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import { profileSchema, type ProfileFormValues } from '../auth.schemas';
import type { AuthUser } from '../auth.types';
import { useUpdateProfile } from '../hooks/useAuth';

export const ProfileForm: React.FC<{ user: AuthUser }> = ({ user }) => {
  const update = useUpdateProfile();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: user.username,
      email: user.email,
      newPassword: '',
      confirmPassword: '',
      currentPassword: '',
    },
  });

  return (
    <form
      onSubmit={handleSubmit(({ username, email, newPassword, currentPassword }) =>
        update.mutate(
          {
            currentPassword,
            ...(username !== user.username && { username }),
            ...(email !== user.email && { email }),
            ...(newPassword && { newPassword }),
          },
          {
            onSuccess: (saved) =>
              reset({
                username: saved.username,
                email: saved.email,
                newPassword: '',
                confirmPassword: '',
                currentPassword: '',
              }),
          },
        ),
      )}
      noValidate
      className="space-y-4"
    >
      {update.isError && <Alert>{getApiErrorMessage(update.error)}</Alert>}
      {update.isSuccess && <Alert variant="info">Your changes were saved.</Alert>}
      <Input
        label="Username"
        autoComplete="username"
        error={errors.username?.message}
        {...register('username')}
      />
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <Input
        label="New password (leave empty to keep the current one)"
        type="password"
        autoComplete="new-password"
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <Input
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <Input
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <p className="text-xs text-slate-500">
        Changing your password also signs you out on your other devices, usually within minutes.
      </p>
      <Button type="submit" isLoading={update.isPending}>
        Save changes
      </Button>
    </form>
  );
};
