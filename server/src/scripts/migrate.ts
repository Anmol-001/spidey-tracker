/**
 * Data migration CLI: brings incidents stored by earlier versions up to the current schema.
 * Safe to run more than once; each step only touches documents that still need it.
 *
 * - Categories that are no longer offered (the emergency set: crime, fire, accident, medical,
 *   natural_disaster) become `other`, so the documents pass validation on their next save.
 * - Incidents without support fields get `supporters: []` and `supportCount: 0`, so sorting by
 *   support treats them as unsupported.
 * - Photos without a kind are marked `report`.
 *
 * Usage:
 *   npm run db:migrate --workspace=server            (development, via tsx)
 *   node dist/scripts/migrate.js                      (production build)
 *
 * Requires direct database access (MONGODB_URI).
 */
import { database } from '../shared/config/database.js';
import { logger } from '../shared/config/logger.js';
import { Incident } from '../modules/incident/incident.model.js';
import { ATTACHMENT_KIND, INCIDENT_CATEGORY } from '../modules/incident/incident.constants.js';

export interface MigrationResult {
  recategorized: number;
  supportInitialized: number;
  photosTagged: number;
}

/** Runs every migration step against the connected database */
export async function migrate(): Promise<MigrationResult> {
  const recategorized = await Incident.updateMany(
    { category: { $nin: Object.values(INCIDENT_CATEGORY) } },
    { $set: { category: INCIDENT_CATEGORY.OTHER } },
    { timestamps: false },
  ).exec();

  const supportInitialized = await Incident.updateMany(
    { supportCount: { $exists: false } },
    { $set: { supporters: [], supportCount: 0 } },
    { timestamps: false },
  ).exec();

  const photosTagged = await Incident.updateMany(
    { attachments: { $elemMatch: { kind: { $exists: false } } } },
    { $set: { 'attachments.$[untagged].kind': ATTACHMENT_KIND.REPORT } },
    { arrayFilters: [{ 'untagged.kind': { $exists: false } }], timestamps: false },
  ).exec();

  return {
    recategorized: recategorized.modifiedCount,
    supportInitialized: supportInitialized.modifiedCount,
    photosTagged: photosTagged.modifiedCount,
  };
}

async function main(): Promise<number> {
  await database.connect();

  // database.connect() does not throw on failure (standalone server mode), so check explicitly
  if (!database.isConnected()) {
    logger.error('Could not connect to MongoDB. Check MONGODB_URI.');
    return 1;
  }

  try {
    const result = await migrate();
    logger.info(
      `✅ Migration complete: ${result.recategorized} incidents moved to "other", ` +
        `${result.supportInitialized} given support fields, ${result.photosTagged} with photos tagged`,
    );
    return 0;
  } catch (error) {
    logger.error('Migration failed', error);
    return 1;
  } finally {
    await database.disconnect();
  }
}

// Run only as a CLI, so tests can import migrate() without connecting or exiting
if (process.argv[1] && /migrate\.(ts|js)$/.test(process.argv[1])) {
  void main().then((code) => process.exit(code));
}
