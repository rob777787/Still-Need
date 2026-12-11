# Still Need

A missing-document chaser for a solo tax preparer. Add a client, pick the documents they still owe,
send one private link. The client opens it on their phone (no account, no password) and takes a photo
or uploads a PDF for each item. You see what's in, what's missing, and what's overdue. Reminders go out
until the list is done, then stop.

Still Need is not tax software. It doesn't calculate, file, invoice, or read documents.

## Run it locally (one command)

Needs Docker. No cloud keys.

```sh
docker compose up
```

Open http://localhost:3000 and log in as **demo@stillneed.local** / **stillneed-demo**.
The first start installs packages, applies migrations and seeds demo data (a minute or two).

Seed data: one preparer (Dana Reyes, EA) and two clients for the current tax year.
Maria Lopez has a live link, one received W-2, and two items still missing. James Carter is complete.
Maria's link is printed in the log and shown on her page.

Email is not sent in development. It's written to the server log and to **Dev inbox** in the top bar,
which only shows the logged-in preparer's own emails and doesn't exist in production.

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
sign up, add a client, create and email a link, photograph a W-2 from a phone with no account onto the right row,
dashboard moves from missing to received, a fake JPEG is rejected by content, refresh shows saved files,
a reminder is generated for the missing item exactly once (including two concurrent attempts),
no reminder once the list is complete, a revoked link stops working (page and upload API),
a second preparer gets 404 on the first one's client, file and zip, password reset works once and logs
out other sessions, and login is rate limited.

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
