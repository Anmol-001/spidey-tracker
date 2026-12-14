import { describe, expect, it } from 'vitest';
import { reportIncidentSchema } from './incident.schemas';

const valid = {
  title: 'Garbage not collected',
  description: 'Bins on Lane 4 have not been emptied for a week.',
  category: 'garbage',
  latitude: 18.52,
  longitude: 73.86,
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
