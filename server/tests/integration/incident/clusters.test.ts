import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;
type Cluster = {
  latitude: number;
  longitude: number;
  count: number;
  bounds: { south: number; west: number; north: number; east: number };
  incident: { id: string; title: string; status: string } | null;
};

// Three reports within ~50 m in lower Manhattan (one cell at zoom 12, three at zoom 17),
// one in Brooklyn (~6 km away) and one in London
const PLACES = {
  nycA: [40.7128, -74.006],
  nycB: [40.7131, -74.0057],
  nycC: [40.7125, -74.0062],
  brooklyn: [40.6782, -73.9442],
  london: [51.5074, -0.1278],
} as const;
const NYC_BBOX = '-74.3,40.5,-73.7,40.9';

describe('GET /api/v1/incidents/clusters', () => {
  let viewer: Auth;
  const ids: Record<string, string> = {};

  const clusters = (query: string) =>
    api.get(`/api/v1/incidents/clusters?${query}`).set(viewer.headers);

  beforeEach(async () => {
    viewer = await createAuthenticatedUser('citizen');
    for (const [name, [latitude, longitude]] of Object.entries(PLACES)) {
      const doc = await Incident.create({
        title: `Incident ${name}`,
        description: 'Seen from the street corner.',
        category: 'other',
        latitude,
        longitude,
        createdBy: viewer.user._id,
        status: name === 'nycC' ? 'resolved' : 'open',
      });
      ids[name] = doc._id.toString();
    }
  });

  it('groups incidents that are close together at the requested zoom', async () => {
    const res = await clusters(`zoom=12&bbox=${NYC_BBOX}`).expect(200);
    const [group, lone] = res.body.data.clusters as Cluster[];

    expect(res.body.data.total).toBe(4);
    expect(res.body.data.clusters).toHaveLength(2);
    expect(group).toMatchObject({ count: 3, incident: null });
    expect(group!.latitude).toBeCloseTo(40.7128, 3);
    expect(group!.longitude).toBeCloseTo(-74.006, 3);
    expect(group!.bounds).toEqual({
      south: 40.7125,
      west: -74.0062,
      north: 40.7131,
      east: -74.0057,
    });
    expect(lone).toEqual({
      latitude: 40.6782,
      longitude: -73.9442,
      count: 1,
      bounds: { south: 40.6782, west: -73.9442, north: 40.6782, east: -73.9442 },
      incident: { id: ids['brooklyn'], title: 'Incident brooklyn', status: 'open' },
    });
  });

  it('bounds a world-zoom cluster by its incidents, so the map can fit them all', async () => {
    const world = await clusters('zoom=2').expect(200);
    const city = (world.body.data.clusters as Cluster[]).find((c) => c.count === 4)!;

    // One point of the four would be a street-level view of a single spot
    expect(city.bounds).toEqual({ south: 40.6782, west: -74.0062, north: 40.7131, east: -73.9442 });
  });

  it('covers the whole world without a bbox, and shows each incident from street zoom', async () => {
    const world = await clusters('zoom=2').expect(200);
    expect((world.body.data.clusters as Cluster[]).map((c) => c.count)).toEqual([4, 1]);
    expect(world.body.data.total).toBe(5);

    const street = await clusters(`zoom=17&bbox=${NYC_BBOX}`).expect(200);
    const points = street.body.data.clusters as Cluster[];
    expect(points).toHaveLength(4);
    expect(points.every((c) => c.count === 1 && c.incident !== null)).toBe(true);
  });

  it('applies the list filters and radius search', async () => {
    const open = await clusters(`zoom=12&bbox=${NYC_BBOX}&status=open`).expect(200);
    expect(open.body.data.total).toBe(3);

    const near = await clusters('zoom=17&lat=40.7128&lng=-74.006&radiusKm=1').expect(200);
    const found = (near.body.data.clusters as Cluster[]).map((c) => c.incident?.id).sort();
    expect(found).toEqual([ids['nycA'], ids['nycB'], ids['nycC']].sort());
  });

  it('rejects anonymous calls (401) and bad parameters (400)', async () => {
    await api.get('/api/v1/incidents/clusters?zoom=3').expect(401);
    await clusters('').expect(400); // zoom is required
    await clusters('zoom=23').expect(400);
    await clusters('zoom=2.5').expect(400);
    await clusters('zoom=3&lat=40').expect(400);
    await clusters('zoom=3&page=2').expect(400);
  });
});
