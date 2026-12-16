import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import { loginSchema, type LoginFormValues } from '../auth.schemas';
import { useLogin } from '../hooks/useAuth';

export const LoginForm: React.FC = () => {
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  return (
    <form
      onSubmit={handleSubmit((values) => login.mutate(values))}
      noValidate
      className="space-y-5"
    >
      {login.isError && <Alert>{getApiErrorMessage(login.error)}</Alert>}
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
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" size="lg" className="w-full" isLoading={login.isPending}>
        Sign in
      </Button>
    </form>
  );
};
