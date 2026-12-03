import React from 'react';
import { Badge, type BadgeProps } from '../../../components/ui/Badge';
import {
  SEVERITY_LABELS,
  STATUS_LABELS,
  type IncidentSeverity,
  type IncidentStatus,
} from '../incident.types';

type Variant = NonNullable<BadgeProps['variant']>;

const STATUS_VARIANTS: Record<IncidentStatus, Variant> = {
  open: 'warning',
  in_progress: 'cyber',
  resolved: 'success',
};

const SEVERITY_VARIANTS: Record<IncidentSeverity, Variant> = {
  low: 'secondary',
  medium: 'warning',
  high: 'primary',
  critical: 'danger',
};

export const StatusBadge: React.FC<{ status: IncidentStatus }> = ({ status }) => (
  <Badge variant={STATUS_VARIANTS[status]} size="sm">
    {STATUS_LABELS[status]}
  </Badge>
);

export const SeverityBadge: React.FC<{ severity: IncidentSeverity }> = ({ severity }) => (
  <Badge variant={SEVERITY_VARIANTS[severity]} size="sm">
    {SEVERITY_LABELS[severity]} severity
  </Badge>
);
