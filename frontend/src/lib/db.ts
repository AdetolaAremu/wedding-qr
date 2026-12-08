import "server-only";

import mysql, { type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";

const globalDatabase = globalThis as typeof globalThis & { weddingDatabase?: mysql.Pool };

function createPool() {
  return mysql.createPool({
    // Keep module evaluation build-safe; a missing URL still fails clearly when
    // the first runtime query attempts to connect.
    uri: process.env.DATABASE_URL ?? "mysql://unconfigured:unconfigured@127.0.0.1:3306/unconfigured",
    connectionLimit: 10,
    timezone: "Z",
    decimalNumbers: true,
  });
}

export const db = globalDatabase.weddingDatabase ?? createPool();

if (process.env.NODE_ENV !== "production") globalDatabase.weddingDatabase = db;

export async function rows<T extends RowDataPacket>(sql: string, values: unknown[] = []): Promise<T[]> {
  const [result] = await db.query<T[]>(sql, values);
  return result;
}

export async function row<T extends RowDataPacket>(sql: string, values: unknown[] = []): Promise<T | null> {
  return (await rows<T>(sql, values))[0] ?? null;
}

export async function execute(sql: string, values: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await db.execute<ResultSetHeader>(sql, values as never[]);
  return result;
}

export async function transaction<T>(callback: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
