import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Camera, CircleCheck, HardHat, MapPin, ThumbsUp } from 'lucide-react';
import { HealthStatusCard } from '../features/health/components/HealthStatusCard';
import { Badge } from '../components/ui/Badge';
import { buttonClass } from '../components/ui/Button';
import { useAuth } from '../features/auth/hooks/useAuth';
import { CATEGORY_LABELS, INCIDENT_CATEGORIES } from '../features/incidents/incident.types';
import { CATEGORY_DETAILS } from '../features/incidents/categories';

const STEPS = [
  {
    title: 'Report it',
    desc: 'Add a photo and drop a pin. It takes under a minute.',
    icon: Camera,
  },
  {
    title: 'Back it',
    desc: 'Already reported? Tap "Me too". The more residents back an issue, the higher it ranks.',
    icon: ThumbsUp,
  },
  {
    title: 'Ward team fixes it',
    desc: 'Staff verify the report and assign a field officer. You are told at every step.',
    icon: HardHat,
  },
  {
    title: 'See the proof',
    desc: 'An issue is only closed with a photo of the finished work.',
    icon: CircleCheck,
  },
];

/** Sample journey of one report, shown beside the hero */
const SAMPLE_TIMELINE = [
  { label: 'Reported with photo', who: 'by a resident', done: true },
  { label: 'Verified, 23 residents backed it', who: 'by the ward office', done: true },
  { label: 'Assigned to a field officer', who: 'Roads department', done: true },
  { label: 'Fixed, with an after photo', who: 'closed in 3 days', done: false },
];

export const HomePage: React.FC = () => {
  const { status } = useAuth();
  const signedIn = status === 'authenticated';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="grid gap-10 lg:grid-cols-[1.25fr_1fr] items-center"
      >
        <div className="space-y-6">
          <Badge variant="primary">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            For residents of Indian cities
          </Badge>

          <h1 className="font-heading font-bold text-4xl sm:text-5xl text-slate-900 tracking-tight leading-[1.1]">
            Potholes, garbage, broken streetlights?{' '}
            <span className="text-brand-600">Report it. Track it until it’s fixed.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            CivicPulse sends your report, with a photo and the exact location, to the team that
            looks after your ward. You get a live update when someone is assigned, when work starts,
            and a photo when it’s done.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {signedIn ? (
              <>
                <Link to="/incidents/new" className={buttonClass('primary', 'lg')}>
                  Report an issue
                </Link>
                <Link to="/incidents" className={buttonClass('secondary', 'lg')}>
                  See issues near you
                </Link>
              </>
            ) : (
              <>
                <Link to="/register" className={buttonClass('primary', 'lg')}>
                  Create an account
                </Link>
                <Link to="/login" className={buttonClass('secondary', 'lg')}>
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-6 space-y-4" aria-label="Example of a report">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Roads & potholes
              </p>
              <p className="font-heading font-semibold text-lg text-slate-900">
                Deep pothole near the bus stop
              </p>
              <p className="text-sm text-slate-500">FC Road, Shivajinagar</p>
            </div>
            <Badge variant="info" className="shrink-0 whitespace-nowrap">
              In progress
            </Badge>
          </div>
          <ol className="space-y-3">
            {SAMPLE_TIMELINE.map((step) => (
              <li key={step.label} className="flex gap-3">
                <span
                  className={
                    step.done
                      ? 'mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600'
                      : 'mt-1 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-slate-300'
                  }
                  aria-hidden="true"
                />
                <div className="text-sm">
                  <p className={step.done ? 'text-slate-800' : 'text-slate-500'}>{step.label}</p>
                  <p className="text-xs text-slate-500">{step.who}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </motion.section>

      {/* How it works */}
      <section className="space-y-6" aria-labelledby="how-heading">
        <h2 id="how-heading" className="font-heading font-bold text-2xl text-slate-900">
          How it works
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="surface-card rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-slate-400">Step {i + 1}</span>
                </div>
                <h3 className="font-heading font-semibold text-slate-900">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* What you can report */}
      <section className="space-y-6" aria-labelledby="report-heading">
        <div>
          <h2 id="report-heading" className="font-heading font-bold text-2xl text-slate-900">
            What you can report
          </h2>
          <p className="text-sm text-slate-600">
            Everyday problems that your municipal ward is responsible for.
          </p>
        </div>
        <ul className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {INCIDENT_CATEGORIES.map((category) => {
            const { icon: Icon, hint } = CATEGORY_DETAILS[category];
            return (
              <li key={category} className="surface-card rounded-xl p-4 flex gap-3">
                <Icon className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {CATEGORY_LABELS[category]}
                  </p>
                  <p className="text-xs text-slate-500 leading-snug">{hint}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Service status */}
      <section>
        <HealthStatusCard />
      </section>
    </div>
  );
};
