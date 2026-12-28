import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
import type { Env } from '../config/env';

export type Row = Record<string, unknown>;

export interface RunResult {
  changes: number;
  lastInsertRowid?: number;
}

/**
 * Minimal, driver-agnostic database interface. Every method accepts `?`
 * placeholders and returns plain objects with the SQL column names.
 */
export interface Db {
  readonly client: 'sqlite' | 'mysql';
  query<T extends object = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T extends object = Row>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<RunResult>;
  /** Runs `fn` atomically; the handle passed to `fn` shares the transaction. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Converts JS values to driver-safe parameters (undefined -> null, booleans -> 0/1, objects -> JSON). */
export function normalizeParams(params?: unknown[]): unknown[] {
  if (!params) return [];
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString().slice(0, 19).replace('T', ' ');
    if (typeof p === 'object' && p !== null && !Buffer.isBuffer(p)) return JSON.stringify(p);
    return p;
  });
}

/* -------------------------------------------------------------------------- */
/* SQLite (node:sqlite)                                                        */
/* -------------------------------------------------------------------------- */

class SqliteDb implements Db {
  readonly client = 'sqlite' as const;
  private readonly db: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();
  private lock: Promise<unknown> = Promise.resolve();
  private closed = false;

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    this.db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  }

  private stmt(sql: string): StatementSync {
    let s = this.statements.get(sql);
    if (!s) {
      s = this.db.prepare(sql);
      this.statements.set(sql, s);
    }
    return s;
  }

  /** Serialises every operation: node:sqlite is synchronous, so this only guards transactions. */
  private enqueue<T>(fn: () => T | Promise<T>): Promise<T> {
    const run: Promise<T> = this.lock.then(() => Promise.resolve(fn()), () => Promise.resolve(fn()));
    this.lock = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private execRaw<T>(fn: () => T): T {
    if (this.closed) throw new Error('Database is closed');
    return fn();
  }

  query<T extends object = Row>(sql: string, params?: unknown[]): Promise<T[]> {
    return this.enqueue(() => this.execRaw(() => this.stmt(sql).all(...(normalizeParams(params) as never[])) as unknown as T[]));
  }

  get<T extends object = Row>(sql: string, params?: unknown[]): Promise<T | undefined> {
    return this.enqueue(() => this.execRaw(() => this.stmt(sql).get(...(normalizeParams(params) as never[])) as unknown as T | undefined));
  }

  run(sql: string, params?: unknown[]): Promise<RunResult> {
    return this.enqueue(() =>
      this.execRaw(() => {
        const r = this.stmt(sql).run(...(normalizeParams(params) as never[]));
        const out: RunResult = { changes: Number(r.changes) };
        if (r.lastInsertRowid !== undefined && r.lastInsertRowid !== null) out.lastInsertRowid = Number(r.lastInsertRowid);
        return out;
      }),
    );
  }

  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      this.execRaw(() => this.db.exec('BEGIN'));
      const tx: Db = {
        client: this.client,
        query: <U extends object>(sql: string, params?: unknown[]) =>
          Promise.resolve(this.execRaw(() => this.stmt(sql).all(...(normalizeParams(params) as never[])) as unknown as U[])),
        get: <U extends object>(sql: string, params?: unknown[]) =>
          Promise.resolve(this.execRaw(() => this.stmt(sql).get(...(normalizeParams(params) as never[])) as unknown as U | undefined)),
        run: (sql: string, params?: unknown[]) =>
          Promise.resolve(
            this.execRaw(() => {
              const r = this.stmt(sql).run(...(normalizeParams(params) as never[]));
              return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
            }),
          ),
        transaction: <U>(inner: (t: Db) => Promise<U>) => inner(tx),
        close: async () => undefined,
      };
      try {
        const result = await fn(tx);
        this.execRaw(() => this.db.exec('COMMIT'));
        return result;
      } catch (err) {
        try {
          this.execRaw(() => this.db.exec('ROLLBACK'));
        } catch {
          /* ignore rollback failures */
        }
        throw err;
      }
    });
  }

  async close(): Promise<void> {
    await this.enqueue(() => {
      this.closed = true;
      this.statements.clear();
      this.db.close();
    });
  }
}

/* -------------------------------------------------------------------------- */
/* MySQL (mysql2 pool)                                                         */
/* -------------------------------------------------------------------------- */

class MysqlTx implements Db {
  readonly client = 'mysql' as const;
  constructor(private readonly conn: mysql.PoolConnection) {}

  async query<T extends object = Row>(sql: string, params?: unknown[]): Promise<T[]> {
    const [rows] = (await this.conn.query(sql, normalizeParams(params))) as unknown as [T[]];
    return rows;
  }
  async get<T extends object = Row>(sql: string, params?: unknown[]): Promise<T | undefined> {
    const rows = await this.query<T>(sql, params);
    return rows[0];
  }
  async run(sql: string, params?: unknown[]): Promise<RunResult> {
    const [result] = (await this.conn.query(sql, normalizeParams(params))) as unknown as [mysql.ResultSetHeader];
    const out: RunResult = { changes: Number(result.affectedRows) };
    if (result.insertId) out.lastInsertRowid = Number(result.insertId);
    return out;
  }
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    return fn(this);
  }
  async close(): Promise<void> {
    this.conn.release();
  }
}

class MysqlDb implements Db {
  readonly client = 'mysql' as const;
  private readonly pool: mysql.Pool;

  constructor(env: Env) {
    this.pool = mysql.createPool({
      host: env.mysql.host,
      port: env.mysql.port,
      user: env.mysql.user,
      password: env.mysql.password,
      database: env.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
      // Keep DATETIME as "YYYY-MM-DD HH:MM:SS" strings and DECIMAL as numbers on both drivers.
      dateStrings: true,
      decimalNumbers: true,
      namedPlaceholders: false,
      multipleStatements: false,
    });
  }

  async query<T extends object = Row>(sql: string, params?: unknown[]): Promise<T[]> {
    const [rows] = (await this.pool.query(sql, normalizeParams(params))) as unknown as [T[]];
    return rows;
  }

  async get<T extends object = Row>(sql: string, params?: unknown[]): Promise<T | undefined> {
    const rows = await this.query<T>(sql, params);
    return rows[0];
  }

  async run(sql: string, params?: unknown[]): Promise<RunResult> {
    const [result] = (await this.pool.query(sql, normalizeParams(params))) as unknown as [mysql.ResultSetHeader];
    const out: RunResult = { changes: Number(result.affectedRows) };
    if (result.insertId) out.lastInsertRowid = Number(result.insertId);
    return out;
  }

  async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      try {
        const result = await fn(new MysqlTx(conn));
        await conn.commit();
        return result;
      } catch (err) {
        try {
          await conn.rollback();
        } catch {
          /* ignore */
        }
        throw err;
      }
    } finally {
      conn.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export async function createDb(env: Pick<Env, 'dbClient' | 'sqlitePath' | 'mysql'>): Promise<Db> {
  if (env.dbClient === 'mysql') return new MysqlDb(env as Env);
  return new SqliteDb(env.sqlitePath);
}

/** Splits a .sql file into executable statements (line comments stripped, `;` at line end as separator). */
export function splitSqlStatements(sql: string): string[] {
  const withoutComments = sql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return withoutComments
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
