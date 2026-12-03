import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthCard } from '../features/auth/components/AuthCard';
import { RegisterForm } from '../features/auth/components/RegisterForm';

export const RegisterPage: React.FC = () => {
  const location = useLocation();

  return (
    <AuthCard
      title="Create account"
      subtitle="Report incidents and follow their progress."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" state={location.state} className="text-spider-400 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
};
