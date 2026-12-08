import { hash } from "bcryptjs";
import mysql from "mysql2/promise";

const [name, email, password] = process.argv.slice(2);

if (!process.env.DATABASE_URL || !name || !email || !password) {
  console.error('Usage: npm run db:seed-admin -- "Admin Name" admin@example.com "secure password"');
  console.error("DATABASE_URL must be present in the environment.");
  process.exit(1);
}

const connection = await mysql.createConnection(process.env.DATABASE_URL);
await connection.execute(
  `INSERT INTO users (name, email, password, platform_role) VALUES (?, ?, ?, 'platform_administrator')
   ON DUPLICATE KEY UPDATE name=VALUES(name), password=VALUES(password), platform_role='platform_administrator'`,
  [name, email.toLowerCase(), await hash(password, 12)],
);
await connection.end();
console.log(`Administrator ${email.toLowerCase()} is ready.`);
