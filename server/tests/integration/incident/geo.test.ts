import { describe, it, expect, beforeEach } from 'vitest';
import type { Response } from 'supertest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

describe('GET /api/v1/incidents geospatial filters', () => {
  let headers: { Authorization: string };

  const list = (query: Record<string, string | number>) =>
    api.get('/api/v1/incidents').query(query).set(headers);
  const titles = (res: Response) =>
    res.body.data.items.map((i: { title: string }) => i.title).sort();

  beforeEach(async () => {
    const auth = await createAuthenticatedUser('citizen');
    headers = auth.headers;
    const base = {
      description: 'Geospatial fixture incident.',
      category: 'other',
      createdBy: auth.user._id,
    };
    await Incident.create([
      { ...base, title: 'Times Square', latitude: 40.758, longitude: -73.9855 },
      // About 5.8 km south of Times Square
      { ...base, title: 'Brooklyn Bridge', latitude: 40.7061, longitude: -73.9969 },
      { ...base, title: 'London Eye', latitude: 51.5033, longitude: -0.1196 },
      { ...base, title: 'Fiji', latitude: -17.7134, longitude: 178.065 },
    ]);
  });

  it('filters by radius around a point', async () => {
    const near = await list({ lat: 40.758, lng: -73.9855, radiusKm: 2 }).expect(200);
    expect(titles(near)).toEqual(['Times Square']);

    const wider = await list({ lat: 40.758, lng: -73.9855, radiusKm: 10 }).expect(200);
    expect(titles(wider)).toEqual(['Brooklyn Bridge', 'Times Square']);
    expect(wider.body.data.pagination.total).toBe(2);
  });

  it('filters by bounding box, including boxes that cross the antimeridian', async () => {
    const nyc = await list({ bbox: '-74.1,40.6,-73.9,40.8' }).expect(200);
    expect(titles(nyc)).toEqual(['Brooklyn Bridge', 'Times Square']);

    const pacific = await list({ bbox: '170,-30,-170,0' }).expect(200);
    expect(titles(pacific)).toEqual(['Fiji']);
  });

  it('combines geospatial and attribute filters', async () => {
    await Incident.updateOne({ title: 'Brooklyn Bridge' }, { status: 'resolved' });
    const res = await list({ bbox: '-74.1,40.6,-73.9,40.8', status: 'resolved' }).expect(200);
    expect(titles(res)).toEqual(['Brooklyn Bridge']);
  });

  it('rejects partial radius parameters and malformed boxes (400)', async () => {
    await list({ lat: 40, lng: -73 }).expect(400);
    await list({ bbox: '1,2,3' }).expect(400);
    await list({ bbox: '-74,41,-73,40' }).expect(400);
    await list({ bbox: '-200,0,0,10' }).expect(400);
    await list({ lat: 40, lng: -73, radiusKm: 0 }).expect(400);
  });
});
