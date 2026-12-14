import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthCard } from '../features/auth/components/AuthCard';
import { RegisterForm } from '../features/auth/components/RegisterForm';

export const RegisterPage: React.FC = () => {
  const location = useLocation();

  return (
    <AuthCard
      title="Create account"
      subtitle="Report civic issues in your ward and follow them until they are fixed."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" state={location.state} className="text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
};
