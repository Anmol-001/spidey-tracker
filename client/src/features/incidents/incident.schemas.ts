import { z } from 'zod';
import { INCIDENT_CATEGORIES } from './incident.types';

// Mirrors createIncidentSchema in server/src/modules/incident/incident.validation.ts
const coordinate = (name: string, max: number) =>
  z
    .number({ invalid_type_error: `${name} is required — pick a point on the map` })
    .min(-max, `${name} must be between -${max} and ${max}`)
    .max(max, `${name} must be between -${max} and ${max}`);

export const reportIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters long')
    .max(100, 'Title cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters long')
    .max(2000, 'Description cannot exceed 2000 characters'),
  category: z.enum(INCIDENT_CATEGORIES, { errorMap: () => ({ message: 'Choose a category' }) }),
  latitude: coordinate('Latitude', 90),
  longitude: coordinate('Longitude', 180),
  address: z.string().trim().max(255, 'Address cannot exceed 255 characters'),
});

export type ReportIncidentValues = z.infer<typeof reportIncidentSchema>;
