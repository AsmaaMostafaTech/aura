/**
 * `npm run seed` — wipes the database and inserts the full demo dataset.
 * Usage: npm run seed -w server   (DB_CLIENT / SQLITE_PATH / MYSQL_* honoured)
 */
import { loadEnv } from '../config/env';
import { createDb } from '../db';
import { migrate } from '../db/migrate';
import { resetAndSeed } from './seed';

async function main(): Promise<void> {
  const env = loadEnv();
  const db = await createDb(env);
  await migrate(db);
  console.log(`Seeding ${env.dbClient}${env.dbClient === 'sqlite' ? ` (${env.sqlitePath})` : ` (${env.mysql.host}/${env.mysql.database})`}…`);
  const started = Date.now();
  const summary = await resetAndSeed(db, { uploadDir: env.uploadDir, log: (m) => console.log(`  ${m}`) });
  console.log(
    `Done in ${((Date.now() - started) / 1000).toFixed(1)}s: ${summary.categories} categories, ${summary.collections} collections, ${summary.products} products, ` +
      `${summary.rooms} rooms, ${summary.users} users, ${summary.reviews} reviews, ${summary.coupons} coupons, ${summary.orders} orders, ` +
      `${summary.wishlists} wishlist items, ${summary.designs} designs, ${summary.subscribers} subscribers, ${summary.imagesCopied} images copied to ${env.uploadDir}/seed`,
  );
  await db.close();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
