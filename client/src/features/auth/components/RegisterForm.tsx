import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import { registerSchema, type RegisterFormValues } from '../auth.schemas';
import { useRegister } from '../hooks/useAuth';

export const RegisterForm: React.FC = () => {
  const registerUser = useRegister();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(registerSchema) });

  return (
    <form
      onSubmit={handleSubmit(({ username, email, password }) =>
        registerUser.mutate({ username, email, password }),
      )}
      noValidate
      className="space-y-5"
    >
      {registerUser.isError && <Alert>{getApiErrorMessage(registerUser.error)}</Alert>}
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
        label="Password"
        type="password"
        autoComplete="new-password"
        hint={
          errors.password
            ? undefined
            : 'At least 8 characters, with upper and lower case letters, a number and one of @$!%*?&'
        }
        error={errors.password?.message}
        {...register('password')}
      />
      <Input
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <Button type="submit" size="lg" className="w-full" isLoading={registerUser.isPending}>
        Create account
      </Button>
    </form>
  );
};
