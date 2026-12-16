import { describe, expect, it } from 'vitest';
import { formatDay, formatRelative } from './formatters';
import { withShares } from './shares';

const NOW = new Date('2026-12-17T10:00:00Z');
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString();

describe('formatRelative', () => {
  it('says "just now" for the last minute, and for clocks that run slightly ahead', () => {
    expect(formatRelative(ago(30), NOW)).toBe('just now');
    expect(formatRelative(ago(-5), NOW)).toBe('just now');
  });

  it('counts minutes, hours and days', () => {
    expect(formatRelative(ago(20 * 60), NOW)).toBe('20 minutes ago');
    expect(formatRelative(ago(3 * 3600), NOW)).toBe('3 hours ago');
    expect(formatRelative(ago(86400), NOW)).toBe('yesterday');
    expect(formatRelative(ago(4 * 86400), NOW)).toBe('4 days ago');
  });

  it('gives the day itself once a week has passed', () => {
    expect(formatRelative('2026-12-01T10:00:00Z', NOW)).toBe('1 Dec');
  });
});

describe('formatDay', () => {
  it('adds the year only when it is not the current one', () => {
    expect(formatDay('2026-03-12T10:00:00Z', NOW)).toBe('12 Mar');
    expect(formatDay('2025-03-12T10:00:00Z', NOW)).toBe('12 Mar 2025');
  });
});

describe('withShares', () => {
  it('rounds to whole percentages that always add up to 100', () => {
    const shares = withShares([{ count: 11 }, { count: 2 }, { count: 3 }]).map((p) => p.share);
    expect(shares).toEqual([69, 12, 19]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('gives every part 0% when there is nothing to split', () => {
    expect(withShares([{ count: 0 }, { count: 0 }]).map((p) => p.share)).toEqual([0, 0]);
  });
});
