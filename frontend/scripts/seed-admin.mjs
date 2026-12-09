import { hash } from "bcryptjs";
import pg from "pg";

const [name, email, password] = process.argv.slice(2);

const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? process.env.POSTGRES_URL_NON_POOLING;

if (!connectionString || !name || !email || !password) {
  console.error('Usage: npm run db:seed-admin -- "Admin Name" admin@example.com "secure password"');
  console.error("DATABASE_URL must be present in the environment.");
  process.exit(1);
}

const connection = new pg.Client({
  connectionString,
});
await connection.connect();
await connection.query(
  `INSERT INTO users (name, email, password, platform_role) VALUES ($1, $2, $3, 'platform_administrator')
   ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name, password=EXCLUDED.password, platform_role='platform_administrator'`,
  [name, email.toLowerCase(), await hash(password, 12)],
);
await connection.end();
console.log(`Administrator ${email.toLowerCase()} is ready.`);
