import { describe, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { Incident } from '../../src/modules/incident/incident.model.js';
import { migrate } from '../../src/scripts/migrate.js';

describe('Data migration (npm run db:migrate)', () => {
  // Written straight to the collection, as an older version stored it
  const insertLegacy = (category: string, extra: Record<string, unknown> = {}) =>
    Incident.collection.insertOne({
      title: 'Legacy report',
      description: 'Stored before the civic categories existed.',
      category,
      severity: 'medium',
      status: 'open',
      verification: 'unverified',
      latitude: 19.076,
      longitude: 72.8777,
      createdBy: new Types.ObjectId(),
      history: [],
      createdAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-01'),
      ...extra,
    });

  it('moves retired categories to "other", adds support fields and tags photos', async () => {
    const photo = {
      id: '6f1c7d2e-0b3a-4b9e-9a51-2f3c4d5e6f70',
      contentType: 'image/png',
      size: 10,
      uploadedBy: new Types.ObjectId(),
      uploadedAt: new Date('2025-01-01'),
    };
    const fire = await insertLegacy('fire', { attachments: [photo] });
    const roads = await insertLegacy('roads', { supporters: [], supportCount: 3 });

    const result = await migrate();
    expect(result).toEqual({ recategorized: 1, supportInitialized: 1, photosTagged: 1 });

    const migrated = await Incident.findById(fire.insertedId).lean();
    expect(migrated).toMatchObject({ category: 'other', supportCount: 0, supporters: [] });
    expect(migrated!.attachments[0]!.kind).toBe('report');
    // A migration is not an edit of the report
    expect(migrated!.updatedAt).toEqual(new Date('2025-01-01'));

    const untouched = await Incident.findById(roads.insertedId).lean();
    expect(untouched).toMatchObject({ category: 'roads', supportCount: 3 });
  });

  it('changes nothing the second time', async () => {
    await insertLegacy('medical');
    await migrate();

    expect(await migrate()).toEqual({ recategorized: 0, supportInitialized: 0, photosTagged: 0 });
  });
});
