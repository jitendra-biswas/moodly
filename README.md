# Moodly

Moodly is a calm, responsive mood tracker and personal journal built with Next.js App Router. The app includes mood check-ins, journal editing and search, a mood calendar, data-based insights, profile settings, and a lightweight installable web app.

## Get started

Moodly requires an Auth.js account and a PostgreSQL connection. Configure Supabase and the environment below before using account pages.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Moodly does not provide an anonymous or local-device continuation flow; `/onboarding` redirects to sign-up.

The dev and build scripts use Webpack and automatically select the installed WASM SWC package on Windows, where this machine’s application-control policy blocks native SWC. WASM bindings cannot run Turbopack.

## Connect Supabase Postgres with Prisma

This setup follows the [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma). Supabase hosts PostgreSQL; Prisma is the only database client used by Moodly. Auth.js handles email/password authentication.

1. Create a Supabase project. If Moodly is the only client, you can disable the Supabase Data API in the project's API settings.
2. In the Supabase SQL Editor, create a dedicated Prisma database role. Use a strong, URL-safe password and replace the placeholder before running:

   ```sql
   create user "prisma" with password 'REPLACE_WITH_STRONG_PASSWORD' bypassrls createdb;
   grant "prisma" to "postgres";

   grant usage on schema public to prisma;
   grant create on schema public to prisma;
   grant all on all tables in schema public to prisma;
   grant all on all routines in schema public to prisma;
   grant all on all sequences in schema public to prisma;

   alter default privileges for role postgres in schema public grant all on tables to prisma;
   alter default privileges for role postgres in schema public grant all on routines to prisma;
   alter default privileges for role postgres in schema public grant all on sequences to prisma;
   ```

3. In the Supabase dashboard's **Connect** panel, use the Prisma role and configure the pooler URLs in `.env.local` (copy `.env.example` first):

   ```env
   DATABASE_URL="postgresql://prisma.<project-ref>:<url-encoded-password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://prisma.<project-ref>:<url-encoded-password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
   ```

   `DATABASE_URL` is the transaction pooler for the app. `DIRECT_URL` is the session pooler for Prisma migrations and schema operations. For a server-based deployment, Supabase's session pooler can also be used for `DATABASE_URL`. If using special characters in the password, URL-encode them.

4. Configure Auth.js and Uploadcare:

   ```env
   NEXT_PUBLIC_AUTH_ENABLED=true
   AUTH_SECRET=your-generated-secret
   AUTH_URL=http://localhost:3000
   UPLOADCARE_PUBLIC_KEY=your-uploadcare-public-key
   ```

   Generate `AUTH_SECRET` with `npx auth secret`. Set `AUTH_URL` to your public production origin when deploying. Keep all database URLs and secrets server-side.

5. Create the database tables from the Prisma schema:

   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```

   `npm run dev` also generates Prisma Client. Deploy committed migrations with `npx prisma migrate deploy`. Do not run the initial migration against a database that already contains tables; inspect and baseline that schema first rather than resetting it.

The Prisma schema is in [`prisma/schema.prisma`](./prisma/schema.prisma), and Prisma's datasource and migration directory are configured in [`prisma.config.ts`](./prisma.config.ts). For Supabase connection and role details, see the linked guide above.

## Authentication and data access

Auth.js Credentials handles account sign-up/sign-in and stores scrypt password hashes in PostgreSQL. Sessions are seven-day JWTs in HTTP-only cookies. Moodly APIs derive the user ID from the session and scope each data operation to that account. The dedicated Prisma role bypasses RLS as described in Supabase's guide, so keep its credentials private and never expose them to the browser.

Credentials sign-up currently creates and signs in an account immediately. Email verification and password-reset flows are not configured; add an email provider and those flows before requiring them for a public launch.

## Profile photos

In **Settings → Profile photo**, choose a JPEG, PNG, WebP, or AVIF file from your device (up to 5 MB). Moodly validates the file and uploads it through a same-origin, authenticated server route to Uploadcare using `UPLOADCARE_PUBLIC_KEY`.

## Routes

- `/` — landing page
- `/sign-in` and `/sign-up` — Auth.js email/password authentication
- `/dashboard` — daily check-in, weekly chart, recent journal notes, and reflections
- `/check-in` — guided mood and optional journal entry
- `/journal` — create, edit, search, filter, and delete notes
- `/calendar` — monthly check-in calendar
- `/insights` — descriptive statistics derived from saved check-ins
- `/settings` — profile, theme, and account settings

Moodly allows one mood check-in per date; saving again updates that day’s entry. Journal entries can be attached to a mood. Analytics and insights use only saved entries and remain empty until you add data.

## Checks

```bash
npm run lint
npm run db:validate
npm run build
```
