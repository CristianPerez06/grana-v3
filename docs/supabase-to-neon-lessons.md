# Moving from Supabase to Neon: lessons learned

From moving Pinpoint (website plus phone app) to Neon's free plan in December 2026.
Kept for the next app's move.

## Before you start

- **List every Supabase feature the app uses, not just the database.** Neon gives you
  a database and sign-in, and that's all. File storage, scheduled jobs, live updates
  and custom email templates have no Neon equivalent and each needs its own
  replacement.
- **Check the database add-ons the app uses** (maps, text search, AI search and so
  on). Confirm Neon offers each one before planning anything else.
- **Check the free plan's limits** on storage and computing time against the size of
  the data.
- **Try the riskiest part first, on a throwaway project.** For Pinpoint that was
  sign-in on the phone: Neon has no ready-made kit for React Native, so it was built
  by hand. We knew it worked before anything else was built on top of it.

## Accounts and sign-in

- **Passwords can't be moved, so everyone signs up again.** Link each person's data
  back by email when they do: copy the data with the user link left empty, and have
  a database function fill it in at sign-up and sign-in. Design this before copying
  any data.
- **After the switch, check the linking with a query.** For one account it failed
  without any error, while the other worked. One query showed it, and running the
  linking by hand fixed it.
- **Neon's emails are basic.** They're English only, the wording is fixed, reset
  codes last five minutes, and the shared sender has a sending limit. Prove that an
  email reaches an outside address before switching on "forgot password".
- **Sign-in only works from trusted addresses.** Production should trust only the
  real site; a `development` branch can also allow localhost. Vercel preview links
  can't sign in. The phone has to send the website's address as its origin.
- **Neon's emails can't be customised from the console.** Custom templates need
  your own email provider.

## Database

- **Neon grants no access automatically.** Every table needs its access rules and an
  explicit permission. A missing permission looks like a broken query
  ("permission denied for table …").
- **The Data API caches the database's structure.** After every change, refresh it
  in the console's Data API page, on each branch. Otherwise new columns, tables or
  functions behave as if they don't exist.
- **Supabase's `auth.uid()` and `auth.jwt()` work on Neon too**, so the access rules
  carry over. Anything pointing at a user should point at `neon_auth."user"`. Test
  that link with a probe that rolls itself back.
- **Apply database changes in Neon's SQL editor**, on `development` first, then on
  `production`. There is no migration runner.

## Copying the data

- **Copy tables in dependency order** (trips before places, places before marks).
- **Check the copy with more than row counts.** Compare a fingerprint of each table's
  contents as well: an md5 of the rows, leaving out columns that triggers rewrite.
- **Watch for these in a more complex database:**
  - Number counters (sequences) that generate ids need resetting after the copy, or
    the first new row collides with an old one.
  - Triggers fire during the copy and can rewrite values. Pinpoint's only rewrote
    "last updated" dates, which was harmless.
  - Anything that points at a user needs checking one by one, along with what should
    happen to it when that user is deleted.
- **For more than a few hundred rows, use `pg_dump` and `pg_restore`.** Pasting into
  the SQL editor only worked because Pinpoint's data was tiny.
- **A paused Supabase project has to be restored before you can copy from it**, and
  restoring takes a while.

## The apps

- **Website (Next.js):** Neon's kit turns the service's errors into generic ones,
  so "email already in use" and "wrong code" both came out as one failure. We kept
  the kit for its `/api/auth` route and the proxy, and used a plain Better Auth
  client for everything else.
- **Phone (Expo):**
  - The phone keeps the session cookie in secure storage itself and sends it back by
    hand, with the website's address as origin.
  - iOS reused old database answers. Send `cache-control: no-store` and
    `pragma: no-cache` headers. Not `cache: 'no-store'`, which adds a parameter the
    Data API misreads.
  - Forget the cached database pass whenever the signed-in account changes, or the
    next account reads with the previous one's access.
- **Config:** the apps only need two public addresses, for sign-in and for the Data
  API. The website also needs a server-only cookie secret, a random value of 32+
  characters you generate yourself. Never give a database connection string to an
  app.

## Running the switch

- Use a `development` branch and a `production` branch from day one, each with its
  own accounts.
- Put the deploy settings in place before merging: Vercel for Production and
  Preview, Expo's `production` environment for the phone.
- Run `eas` from the app's folder, not the repo root; from the root it creates a
  brand-new app. Check which Expo account it's signed in to with `eas whoami`.
- Between the merge and everyone signing up, edits on the old site still go to
  Supabase. Keep that window short.
- Keep the old project until everyone has checked their data. Then remove its
  settings and pause it. Delete it a week later.
