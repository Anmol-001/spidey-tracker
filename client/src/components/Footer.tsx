import React from 'react';
import { LogoMark } from './Logo';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-200 bg-white py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <LogoMark className="h-6 w-6" />
          <span>CivicPulse © 2026</span>
        </div>

        <p className="text-xs text-slate-500 text-center md:text-right">
          Report civic issues in your ward and follow them until they are fixed.
        </p>
      </div>
    </footer>
  );
};
