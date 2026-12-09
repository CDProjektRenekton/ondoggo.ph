// Database access. Server-only.
//
// Production: Neon Postgres over HTTP (@neondatabase/serverless). Add Neon
// from the Vercel dashboard (Storage tab) and it sets DATABASE_URL for you.
//
// On your own computer, with no DATABASE_URL, an embedded Postgres (PGlite)
// keeps data in .data/pglite so the admin can be tried out locally. It is
// never used on Vercel: there the site runs without a database until
// DATABASE_URL is set, and the admin says so.

import "server-only";
import { neon } from "@neondatabase/serverless";
import { MIGRATIONS, SCHEMA_VERSION } from "./schema";

export type Row = Record<string, unknown>;
export type Query = { text: string; params?: unknown[] };

type Driver = {
  query(text: string, params?: unknown[]): Promise<Row[]>;
  transaction(queries: Query[]): Promise<Row[][]>;
};

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const onVercel = () => Boolean(process.env.VERCEL);

/** True when orders, messages, visits and admin accounts can be stored. */
export function dbConfigured() {
  return Boolean(url()) || !onVercel();
}

function neonDriver(connection: string): Driver {
  const sql = neon(connection);
  return {
    query: (text, params) => sql.query(text, params as unknown[]) as Promise<Row[]>,
    transaction: (queries) => sql.transaction(queries.map((q) => sql.query(q.text, q.params as unknown[]))) as Promise<Row[][]>,
  };
}

async function localDriver(): Promise<Driver> {
  const { mkdirSync } = await import("node:fs");
  const { join } = await import("node:path");
  // not bundled: this package is only installed for local development
  const { PGlite } = await import(/* webpackIgnore: true */ "@electric-sql/pglite");
  const dir = join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  return {
    query: async (text, params) => (await db.query<Row>(text, params as unknown[])).rows,
    transaction: (queries) =>
      db.transaction(async (tx) => {
        const out: Row[][] = [];
        for (const q of queries) out.push((await tx.query<Row>(q.text, q.params as unknown[])).rows);
        return out;
      }),
  };
}

// one driver and one schema check per server instance
const g = globalThis as unknown as { __odgDb?: Promise<Driver> };

async function connect(): Promise<Driver> {
  const connection = url();
  if (!connection && onVercel()) throw new DbUnavailable();
  const driver = connection ? neonDriver(connection) : await localDriver();
  await migrate(driver);
  return driver;
}

async function migrate(driver: Driver) {
  try {
    const [row] = await driver.query("select version from odg_schema limit 1");
    if (Number(row?.version) >= SCHEMA_VERSION) return;
  } catch {
    // first run: the table does not exist yet
  }
  await driver.transaction([
    ...MIGRATIONS.map((text) => ({ text })),
    { text: "delete from odg_schema" },
    { text: "insert into odg_schema (version) values ($1)", params: [SCHEMA_VERSION] },
  ]);
}

export class DbUnavailable extends Error {
  constructor() {
    super("Database is not connected. Add Neon Postgres in Vercel → Storage, then redeploy.");
  }
}

function driver() {
  g.__odgDb ??= connect().catch((e) => {
    g.__odgDb = undefined; // retry on the next request
    throw e;
  });
  return g.__odgDb;
}

/** Runs one parameterised statement and returns its rows. */
export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await (await driver()).query(text, params)) as T[];
}

/** Runs one statement and returns its first row, if any. */
export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(text, params))[0];
}

/** Runs several statements in one transaction: all of them apply, or none. */
export async function tx(queries: Query[]): Promise<Row[][]> {
  return (await driver()).transaction(queries);
}

/** Manila calendar day of a timestamptz column (UTC+8, no daylight saving). */
export const manilaDay = (col: string) => `((${col} at time zone 'UTC') + interval '8 hours')::date`;
