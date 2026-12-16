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
      className="space-y-5"
    >
      {update.isError && <Alert>{getApiErrorMessage(update.error)}</Alert>}
      {update.isSuccess && <Alert variant="success">Your changes were saved.</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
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
      </div>
      <fieldset className="space-y-4 border-t border-line pt-5">
        <legend className="sr-only">Change password</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="Leave empty to keep your current one."
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            hint="Type the new password again."
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>
        <p className="text-sm text-ink-faint">
          Changing your password also signs you out on your other devices, usually within minutes.
        </p>
      </fieldset>
      <div className="space-y-5 border-t border-line pt-5">
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          hint="Needed to save any change."
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Button type="submit" isLoading={update.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
};
