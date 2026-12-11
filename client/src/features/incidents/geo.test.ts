import { describe, expect, it } from 'vitest';
import { toBbox } from './geo';

const bounds = (west: number, south: number, east: number, north: number) => ({
  getWest: () => west,
  getSouth: () => south,
  getEast: () => east,
  getNorth: () => north,
});

describe('toBbox', () => {
  it('formats a normal viewport as minLng,minLat,maxLng,maxLat', () => {
    expect(toBbox(bounds(-74.1, 40.6, -73.9, 40.8))).toBe('-74.10000,40.60000,-73.90000,40.80000');
  });

  it('wraps longitudes after panning around the world, crossing the antimeridian', () => {
    // 170°E to 190°E is 170°E to 170°W: minLng > maxLng
    expect(toBbox(bounds(170, -30, 190, 0))).toBe('170.00000,-30.00000,-170.00000,0.00000');
    expect(toBbox(bounds(370, 10, 380, 20))).toBe('10.00000,10.00000,20.00000,20.00000');
  });

  it('covers every longitude when the view is wider than the world', () => {
    expect(toBbox(bounds(-300, -85, 300, 85))).toBe('-180.00000,-85.00000,180.00000,85.00000');
  });
});
