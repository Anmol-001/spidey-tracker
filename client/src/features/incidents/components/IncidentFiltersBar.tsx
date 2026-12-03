import React from 'react';
import { Select } from '../../../components/ui/Select';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SEVERITY_LABELS,
  STATUS_LABELS,
} from '../incident.types';

export type FilterKey = 'scope' | 'status' | 'category' | 'severity';

export interface IncidentFiltersBarProps {
  values: Record<FilterKey, string>;
  onChange: (key: FilterKey, value: string) => void;
  /** Personal views available to this user, e.g. "Reported by me" */
  scopeOptions: { value: string; label: string }[];
}

const FILTERS: {
  key: Exclude<FilterKey, 'scope'>;
  label: string;
  options: readonly string[];
  labels: Record<string, string>;
}[] = [
  { key: 'status', label: 'Status', options: INCIDENT_STATUSES, labels: STATUS_LABELS },
  { key: 'category', label: 'Category', options: INCIDENT_CATEGORIES, labels: CATEGORY_LABELS },
  { key: 'severity', label: 'Severity', options: INCIDENT_SEVERITIES, labels: SEVERITY_LABELS },
];

export const IncidentFiltersBar: React.FC<IncidentFiltersBarProps> = ({
  values,
  onChange,
  scopeOptions,
}) => (
  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
    <Select label="Show" value={values.scope} onChange={(e) => onChange('scope', e.target.value)}>
      <option value="">All incidents</option>
      {scopeOptions.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
    {FILTERS.map(({ key, label, options, labels }) => (
      <Select
        key={key}
        label={label}
        value={values[key]}
        onChange={(e) => onChange(key, e.target.value)}
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {labels[o]}
          </option>
        ))}
      </Select>
    ))}
  </div>
);
