import { readFile } from "node:fs/promises";
import pg from "pg";

const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL;

if (!connectionString) {
  console.error("DATABASE_URL or POSTGRES_URL must be present in the environment.");
  process.exit(1);
}

const schema = await readFile(new URL("../database/schema.sql", import.meta.url), "utf8");
const connection = new pg.Client({ connectionString });

await connection.connect();
try {
  await connection.query(schema);
  console.log("PostgreSQL schema is ready.");
} finally {
  await connection.end();
}
