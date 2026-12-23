# Still Need

Contractors send a job and their prices. The owner writes it up and checks every number. The contractor gets back a one-page proposal PDF to forward to their customer.

## Run it

    docker compose up

Open http://localhost:3000. Both logins use the password `stillneed-demo`:

- `demo@stillneed.local` is a contractor
- `owner@stillneed.local` is the owner, who sees the desk

Without Docker, start Postgres and run `npm install`, then `npm run local`.

## How a job moves

1. A contractor sends notes and photos at `/jobs/new`. The owner gets an email.
2. At `/desk` the owner writes the proposal. Sending is blocked until every line has a price, the payments match the total, the deposit is inside California's limit, and a license number is on file for jobs of $1,000 or more. Prices that aren't in the contractor's notes are pointed out.
3. The contractor looks it over, asks for changes or pays, and gets the PDF and a link to text.

The contractor and their customer only ever see the last version the owner sent (`Job.sent`), never the one being edited (`Job.draft`).

## Production settings

See `.env.example`. New for this version:

- `OWNER_EMAIL`: the login that gets the desk. It works once that account's email is confirmed.
- `ANTHROPIC_API_KEY`: optional. Adds a "Draft it" button at the desk. Only the job notes are sent. Prices the draft makes up are thrown out.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`: card payments need a live key. Until then contractors are told to email `SUPPORT_EMAIL`, and the owner marks a proposal paid at the desk.

The container applies database migrations when it starts.

## Checks

    npm run typecheck
    npm run test:e2e     # needs the dev server running, OWNER_EMAIL set, and the seed loaded

To include the payment checks, give the server and the test the same `STRIPE_SECRET_KEY=sk_test_x` and `STRIPE_WEBHOOK_SECRET=whsec_x`. Nothing is sent to Stripe.

## Left over from the tax version

The old tables and any files in them are untouched. Nothing in the app shows them any more. Accounts that chose to delete old files after a set time still have that done.
