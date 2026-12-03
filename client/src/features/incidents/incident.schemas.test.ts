import { describe, expect, it } from 'vitest';
import { reportIncidentSchema } from './incident.schemas';

const valid = {
  title: 'Fire on 5th',
  description: 'Smoke coming out of the second floor.',
  category: 'fire',
  latitude: 40.7,
  longitude: -74,
  address: '',
};

describe('reportIncidentSchema', () => {
  it('accepts a valid report with an empty address', () => {
    expect(reportIncidentSchema.safeParse(valid).success).toBe(true);
  });

  it('asks for a map point when coordinates are missing (NaN from empty inputs)', () => {
    const result = reportIncidentSchema.safeParse({ ...valid, latitude: Number.NaN });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/pick a point on the map/);
  });

  it('rejects out-of-range coordinates and unknown categories', () => {
    expect(reportIncidentSchema.safeParse({ ...valid, longitude: 181 }).success).toBe(false);
    expect(reportIncidentSchema.safeParse({ ...valid, category: 'alien' }).success).toBe(false);
  });
});
