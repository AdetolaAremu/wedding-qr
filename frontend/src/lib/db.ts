import "server-only";

import { Pool, types, type PoolClient, type QueryResultRow } from "pg";

types.setTypeParser(20, Number);
types.setTypeParser(1700, Number);

const globalDatabase = globalThis as typeof globalThis & { weddingDatabase?: Pool };

function secureConnectionString(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (["prefer", "require", "verify-ca"].includes(url.searchParams.get("sslmode") ?? "")) {
      url.searchParams.set("sslmode", "verify-full");
    }
    return url.toString();
  } catch {
    return value;
  }
}

function createPool() {
  const connectionString = secureConnectionString(process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? process.env.POSTGRES_URL_NON_POOLING);
  return new Pool({
    connectionString: connectionString ?? "postgresql://unconfigured:unconfigured@127.0.0.1:5432/unconfigured",
    max: 3,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  });
}

export const db = globalDatabase.weddingDatabase ?? createPool();

if (process.env.NODE_ENV !== "production") globalDatabase.weddingDatabase = db;

function postgresSql(sql: string): string {
  let position = 0;
  return sql.replace(/\?/g, () => `$${++position}`);
}

export async function rows<T extends QueryResultRow>(sql: string, values: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(postgresSql(sql), values)).rows;
}

export async function row<T extends QueryResultRow>(sql: string, values: unknown[] = []): Promise<T | null> {
  return (await rows<T>(sql, values))[0] ?? null;
}

export type ExecuteResult = { insertId: number; rowCount: number };
export type TransactionClient = PoolClient & {
  execute: (sql: string, values?: unknown[]) => Promise<unknown>;
};

export async function execute(sql: string, values: unknown[] = []): Promise<ExecuteResult> {
  const trimmed = sql.trim();
  const query = /^INSERT\s/i.test(trimmed) && !/\bRETURNING\b/i.test(trimmed)
    ? `${trimmed.replace(/;$/, "")} RETURNING id`
    : trimmed;
  const result = await db.query<{ id?: number }>(postgresSql(query), values);
  return { insertId: Number(result.rows[0]?.id ?? 0), rowCount: result.rowCount ?? 0 };
}

export async function transaction<T>(callback: (client: TransactionClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  const adapter = new Proxy(client, {
    get(target, property, receiver) {
      if (property === "execute") {
        return (sql: string, values: unknown[] = []) => target.query(postgresSql(sql), values);
      }
      return Reflect.get(target, property, receiver);
    },
  }) as TransactionClient;
  try {
    await client.query("BEGIN");
    const result = await callback(adapter);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
