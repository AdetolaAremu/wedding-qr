# Wedding QR

This directory is the full-stack Next.js wedding guest-access application. The previous Laravel implementation remains in `../backend` for reference and is not required at runtime.

## Local setup

1. Create a MySQL database.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`.
3. Apply the schema and create the first administrator:

```bash
mysql -u your_user -p your_database < database/schema.sql
npm run db:seed-admin -- "Admin Name" admin@example.com "secure password"
```

4. Start the application:

```bash
npm run dev
```

The UI and API are both served from `http://localhost:3000`.

## Hostinger deployment

Deploy this `frontend` directory as a Node.js Next.js application. Configure the same three environment variables, apply `database/schema.sql` to the production MySQL database, and run `npm run build` followed by `npm run start`.
