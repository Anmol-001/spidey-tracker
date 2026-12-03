import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthCard } from '../features/auth/components/AuthCard';
import { LoginForm } from '../features/auth/components/LoginForm';

export const LoginPage: React.FC = () => {
  const location = useLocation();

  return (
    <AuthCard
      title="Sign in"
      subtitle="Access the incident network."
      footer={
        <>
          No account?{' '}
          <Link to="/register" state={location.state} className="text-spider-400 hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthCard>
  );
};
