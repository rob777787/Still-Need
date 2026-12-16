# Still Need

Client content collection for web designers and small studios, sold as a subscription (14-day free trial, then a monthly plan through Stripe).

Add a client and their project, tick what they still owe you (logo, photos, About text, prices, hours),
and send one private link. The client opens it on their phone or laptop (no account, no password), uploads
files for "files" items and types answers for "typed" items. You see what's in, what's missing, and what's
late against the content date. Reminders go out until the list is done, then stop. The zip download holds
every file plus all typed answers in one text file.

Still Need doesn't read, analyze or edit what clients send, and it isn't for passwords.
(It started as a tax-document chaser; the database still has a `taxYear` column that is set automatically and no longer shown.)

## Run it locally (one command)

Needs Docker. No cloud keys.

```sh
docker compose up
```

Open http://localhost:3000 and log in as **demo@stillneed.local** / **stillneed-demo**.
The first start installs packages, applies migrations and seeds demo data (a minute or two).

Seed data: one designer (Sam Okafor, Northside Studio) and two clients.
Rosa Martinez has a live link, a received logo, a typed About text, and two items still missing. James Carter is complete.
Maria's link is printed in the log and shown on her page.

Email is not sent in development. It's written to the server log and to **Dev inbox** in the top bar,
which only shows the logged-in preparer's own emails and doesn't exist in production.

After pulling new code, restart the app so it installs new packages and applies database changes:

```sh
docker compose down
docker compose up
```

Your demo data is kept.

Already have Postgres? `cp .env.example .env`, point `DATABASE_URL` at it, then `npm install && npm run local`.

To try the client page on a real phone, set `APP_URL` to your computer's LAN address
(e.g. `http://192.168.1.20:3000`) so the links point there. The camera button needs HTTPS on some phones;
"Upload file" works over plain HTTP and still offers the camera.

## End-to-end check

With the app running (`npm run local`, against your own Postgres):

```sh
npx playwright install chromium   # once; or set PW_CHANNEL=chrome to use installed Chrome
PW_CHANNEL=chromium npm run test:e2e
```

It drives a desktop preparer and an emulated iPhone through the whole flow and prints PASS/FAIL for each check:
sign up, add a client, create and email a link, photograph a logo from a phone with no account onto the right row, type an answer,
dashboard moves from missing to received, a fake JPEG is rejected by content, refresh shows saved files,
a reminder is generated for the missing item exactly once (including two concurrent attempts),
no reminder once the list is complete, a revoked link stops working (page and upload API),
a second preparer gets 404 on the first one's client, file and zip, password reset works once and logs
out other sessions, and login is rate limited.

Bulk checks (spreadsheet import, emailing everyone their link, copying clients into a new tax year):

```sh
npm run test:bulk
```

Billing checks (trial, expired trial, signed Stripe webhooks, cancellation), with the app started with Stripe test settings:

```sh
STRIPE_SECRET_KEY=sk_test_x STRIPE_WEBHOOK_SECRET=whsec_test STRIPE_PRICE_ID=price_x npm run dev
STRIPE_SECRET_KEY=sk_test_x STRIPE_WEBHOOK_SECRET=whsec_test npm run test:billing
```

## Billing

Off when `STRIPE_SECRET_KEY` is empty (every account is fully active; that's how local development runs).
When on: new accounts get a 14-day trial with no card. After it ends, or after a subscription is cancelled,
the preparer can still log in, open and download everything, but can't add clients, create or email links,
or send reminders; automatic reminders pause. Existing client links keep accepting uploads so clients are never
stuck. Subscribing uses Stripe Checkout; card changes, invoices and cancelling use the Stripe customer portal.
Subscription state arrives by webhook at `/api/stripe/webhook` (signature checked, each event handled once).

## How it works

| Area | Where |
| --- | --- |
| Data model | `prisma/schema.prisma` |
| Preparer auth (argon2id, session cookie) | `src/lib/auth.ts`, `src/app/actions/auth.ts` |
| Client links (256-bit tokens, stored as SHA-256) | `src/lib/links.ts` |
| Reminder rule and idempotency | `src/lib/reminders.ts` |
| Public upload | `src/app/api/c/[token]/upload/route.ts` |
| File type check by content | `src/lib/filetype.ts` |
| Storage (disk / S3 / R2) | `src/lib/storage.ts` |
| Client page | `src/app/c/[token]/` |

**Reminders.** If the link was sent and anything is still missing, the client is emailed every 3 days
(changeable per client), up to 6 times. Never to a complete, archived or revoked-link client, or a client with no email.
Each reminder claims a `(link, sequence)` row with a unique constraint before sending, so a retry,
a second server, or a double click can't email the same reminder twice. The server runs a pass every
15 minutes (`REMINDER_INTERVAL_MINUTES`); you can also call `POST /api/cron/reminders` with
`Authorization: Bearer $CRON_SECRET` from any scheduler, or run `npm run reminders`.

**Statuses.** Not sent: no link sent yet. Waiting: sent, still missing. Overdue: still missing 14+ days
after the link went out. Complete: nothing missing. "Received in person" counts as received; "not needed" is left out.

**Copying the link or the text** marks the link as sent, which starts the reminder clock. There is no SMS;
"Copy text" gives you a message to paste into your own texting app.

## Trust features

- **Two-step login** (authenticator app, 10 one-time backup codes). A password reset link alone never gets past it.
- **Email verification.** Until confirmed, a preparer can copy links but Still Need won't email clients for them.
- **Activity log** per client (uploads, "I don't have this", file views, zip downloads, deletions, links, reminders)
  and per account (sign-ins, failed sign-ins, password, email and two-step changes). No contents, tokens or passwords.
- **Retention.** Optional automatic deletion of uploaded files 6 to 60 months after a client is archived; runs with the reminder pass.
- **Upload notifications** to the preparer: at most one per client every 30 minutes, plus one when a list is complete.
- Changing the account email unverifies it and tells the old address.

## Security notes

- Client token: 32 random bytes. Looked up by SHA-256 hash. It's also kept encrypted (AES-256-GCM,
  key derived from `APP_SECRET`) so you can copy the link again and reminders can include it.
  Changing `APP_SECRET` makes existing links uncopyable; revoke and reissue them.
- A token grants access to its one client only. Revoking marks it dead at once; archived clients' links
  stop working too.
- Every preparer query is scoped by the signed-in preparer's id (`where: { id, preparerId }`), including
  file and zip routes. Other preparers get a 404.
- Files are stored under random keys outside `/public`, served only through `/api/files/:id` (owner) or
  `/api/c/:token/files/:id` (that client), with `nosniff`, a sandboxing CSP and `no-store`.
- Uploads: JPEG, PNG, HEIC, PDF identified by their bytes, max 15 MB. Never executed.
- Rate limits (stored in Postgres, so they work across instances): login, sign-up, forgot password,
  and the public upload routes (per IP and per token).
- Passwords: argon2id. Password reset links are single use, expire in an hour, and end all sessions.
- Production: HTTP is redirected to HTTPS, HSTS is set, the session cookie is `__Host-`, `httpOnly`,
  `Secure`, `SameSite=Lax`. `Referrer-Policy: no-referrer` everywhere so tokens don't leak.
- Logs never include file contents or passwords. In production, email bodies (which contain links)
  are not logged. In development, `next dev` prints request paths, which include client tokens;
  `next start` / the production image does not.

## Going live (Render, about an hour)

Any host that runs a Docker image works. These steps use Render because it also gives you Postgres.

1. **Stripe.** Create a product "Still Need" with a monthly recurring price of $29 and copy the price ID.
   Under Settings > Billing > Customer portal, turn the portal on (allow cancelling and updating cards).
2. **Cloudflare R2.** Create a bucket (keep public access off). Create an R2 API token with read and write access
   to that bucket only. Note the account endpoint `https://<account-id>.r2.cloudflarestorage.com`.
3. **Resend.** Add and verify your sending domain, then create an API key.
4. **Render.** New Postgres database. Then New Web Service from this GitHub repo, runtime Docker.
   Set the environment variables from `.env.example` (production section), with `DATABASE_URL` from the
   Render database, `S3_REGION=auto`, `S3_ENDPOINT` from step 2, `TRUST_PROXY=1`, and `CRON_SECRET` set to a long random value.
5. **Domain.** Add your domain in Render (HTTPS is automatic) and set `APP_URL` to it.
6. **Stripe webhook.** Add an endpoint `https://<your domain>/api/stripe/webhook` for the events
   `checkout.session.completed` and `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`.
   Put its signing secret in `STRIPE_WEBHOOK_SECRET` and redeploy.
7. **Try it** with Stripe in test mode first (test keys, card 4242 4242 4242 4242), then switch to live keys.

Reminders run inside the app every 15 minutes. If your host sleeps idle apps, also add a cron job that calls
`POST /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET` hourly.

Set `LEGAL_NAME` and `SUPPORT_EMAIL` so the Terms and Privacy pages name your business. Have a lawyer review those
pages before you take payments: they are a solid starting point, not legal advice.

## Production

1. Postgres (any managed provider).
2. A **private** S3 bucket or Cloudflare R2 bucket with no public access. Create an access key limited to that bucket.
3. A Resend account with a verified sending domain.
4. Set the production variables in `.env.example` (`APP_SECRET` from `openssl rand -hex 32`).
5. Build and run the image behind HTTPS:

```sh
docker build -t still-need .
docker run -p 3000:3000 --env-file .env.production still-need
```

The container applies migrations on start. Put it behind a TLS-terminating proxy that sets
`X-Forwarded-Proto`, and set `TRUST_PROXY=1` so rate limits see the real client IP.
