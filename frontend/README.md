# Wedding QR

This directory is the full-stack Next.js wedding guest-access application. The previous Laravel implementation remains in `../backend` for reference and is not required at runtime.

## Local setup

1. Create a PostgreSQL database (Vercel Postgres or a local PostgreSQL instance).
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`.
3. Apply the schema and create the first administrator:

```bash
npm run db:migrate
npm run db:seed-admin -- "Admin Name" admin@example.com "secure password"
```

4. Start the application:

```bash
npm run dev
```

The UI and API are both served from `http://localhost:3000`.

## Vercel deployment

Connect a Vercel Postgres database and configure `AUTH_SECRET`. The app accepts Vercel's `POSTGRES_URL` variables or a standard `DATABASE_URL`.

To send invitation emails, configure `GMAIL_USER` and `GMAIL_PASSWORD`. `GMAIL_PASSWORD` must be a Google App Password (2-Step Verification must be enabled), not the account's normal password. Messages are sent as `SayChis27 <GMAIL_USER>`. Email delivery remains hidden and blocked unless both `INVITATION_EMAIL_ENABLED` and `NEXT_PUBLIC_INVITATION_EMAIL_ENABLED` are explicitly set to `true`.

Pull the production environment locally, initialize the database, and create the first administrator:

```bash
vercel env pull .env
npm run db:migrate
npm run db:seed-admin -- "Admin Name" admin@example.com "secure password"
```

Redeploy after the schema and administrator are ready.
