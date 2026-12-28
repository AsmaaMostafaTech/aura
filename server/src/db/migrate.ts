import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA_DIR } from '../utils/paths';
import { splitSqlStatements, type Db } from './index';

/** Executes the CREATE TABLE/INDEX statements for the active driver. Idempotent. */
export async function migrate(db: Db): Promise<{ client: 'sqlite' | 'mysql'; statements: number }> {
  const file = db.client === 'mysql' ? 'schema.mysql.sql' : 'schema.sqlite.sql';
  const sql = fs.readFileSync(path.join(SCHEMA_DIR, file), 'utf8');
  const statements = splitSqlStatements(sql);
  for (const statement of statements) {
    await db.run(statement);
  }
  return { client: db.client, statements: statements.length };
}
