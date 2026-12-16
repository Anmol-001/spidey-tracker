import React from 'react';
import { Link } from 'react-router-dom';
import { buttonClass } from '../components/ui/Button';
import { useAuth } from '../features/auth/hooks/useAuth';
import { CATEGORY_LABELS, INCIDENT_CATEGORIES } from '../features/incidents/incident.types';
import { CATEGORY_DETAILS } from '../features/incidents/categories';
import { KerbStages } from '../features/incidents/components/StatusKerb';

export const HomePage: React.FC = () => {
  const { status } = useAuth();
  const signedIn = status === 'authenticated';

  return (
    <div className="mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8">
      {/* Hero: the promise, then the kerb that every issue walks along */}
      <section aria-labelledby="hero-heading" className="pb-16 pt-12 sm:pb-20 sm:pt-20">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
          <h1
            id="hero-heading"
            className="heading-display text-[3.25rem] leading-[0.95] sm:text-6xl lg:text-[5.25rem] lg:leading-[0.92]"
          >
            Report the pothole.
            <br />
            Follow it to the fix.
          </h1>
          <div className="space-y-6 lg:pb-2">
            <p className="text-lg leading-relaxed text-ink-muted">
              CivicPulse sends your report, with a photo and the exact spot, to the team that looks
              after your ward. You hear when someone is assigned and when work starts, and you see a
              photo when it is done.
            </p>
            <div className="flex flex-wrap gap-3">
              {signedIn ? (
                <>
                  <Link to="/incidents/new" className={buttonClass('primary', 'lg')}>
                    Report an issue
                  </Link>
                  <Link to="/incidents?view=map" className={buttonClass('secondary', 'lg')}>
                    See issues near you
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register" className={buttonClass('primary', 'lg')}>
                    Create account
                  </Link>
                  <Link to="/login" className={buttonClass('secondary', 'lg')}>
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <KerbStages
          className="mt-16 sm:mt-20"
          mode="legend"
          size="lg"
          animate
          label="How an issue gets fixed"
          stages={[
            {
              label: 'Open',
              detail:
                'You report it with a photo and a pin. Neighbours facing the same problem tap “Me too”, so the worst problems rise to the top.',
            },
            {
              label: 'In progress',
              detail:
                'Ward staff verify the report and send a field officer. You are told the moment work starts.',
            },
            {
              label: 'Resolved',
              detail:
                'An issue only closes with a photo of the finished work, so everyone can see the fix.',
            },
          ]}
        />
      </section>

      {/* What the ward looks after */}
      <section aria-labelledby="report-heading" className="border-t border-line py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] lg:gap-16">
          <div className="space-y-3">
            <h2 id="report-heading" className="heading-display text-3xl">
              What you can report
            </h2>
            <p className="text-ink-muted">
              Everyday problems your municipal ward is responsible for. If it is on a public road,
              lane or footpath, it belongs here.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {INCIDENT_CATEGORIES.map((category) => {
              const { icon: Icon, hint } = CATEGORY_DETAILS[category];
              return (
                <li key={category} className="flex gap-4 border-t border-line py-5">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">{CATEGORY_LABELS[category]}</p>
                    <p className="mt-0.5 text-sm text-ink-muted">{hint}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
};
