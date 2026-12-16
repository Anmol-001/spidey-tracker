import React from 'react';
import { Link } from 'react-router-dom';
import { buttonClass } from '../components/ui/Button';

export const NotFoundPage: React.FC = () => (
  <div className="mx-auto w-full max-w-page flex-1 px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
    <div className="max-w-reading space-y-6">
      <h1 className="heading-display text-5xl sm:text-6xl">This page doesn&apos;t exist</h1>
      <p className="text-lg text-ink-muted">
        The link may be old or mistyped. Issues stay at the address they were reported under, unless
        an admin deleted them.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link to="/incidents" className={buttonClass('primary', 'lg')}>
          Go to issues
        </Link>
        <Link to="/" className={buttonClass('secondary', 'lg')}>
          Home
        </Link>
      </div>
    </div>
  </div>
);
