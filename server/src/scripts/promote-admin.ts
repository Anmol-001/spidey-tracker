/**
 * Admin bootstrap CLI: promotes an already registered account to an active admin.
 *
 * Usage:
 *   npm run admin:promote --workspace=server -- user@example.com   (development, via tsx)
 *   node dist/scripts/promote-admin.js user@example.com             (production build)
 *
 * Requires direct database access (MONGODB_URI), so it cannot be triggered over HTTP.
 */
import { database } from '../shared/config/database.js';
import { logger } from '../shared/config/logger.js';
import { userService } from '../modules/user/user.service.js';
import { ApiError } from '../shared/utils/apiError.js';

async function main(): Promise<number> {
  const email = process.argv[2];

  if (!email) {
    logger.error('Usage: promote-admin <email>');
    return 1;
  }

  await database.connect();

  // database.connect() does not throw on failure (standalone server mode), so check explicitly
  if (!database.isConnected()) {
    logger.error('Could not connect to MongoDB. Check MONGODB_URI.');
    return 1;
  }

  try {
    const user = await userService.promoteToAdmin(email);
    logger.info(`✅ ${user.username} <${user.email}> is now an active admin`);
    return 0;
  } catch (error) {
    logger.error(error instanceof ApiError ? error.message : 'Failed to promote user', error);
    return 1;
  } finally {
    await database.disconnect();
  }
}

void main().then((code) => process.exit(code));
