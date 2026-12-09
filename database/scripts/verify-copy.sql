-- =============================================================================
-- verify-copy.sql — a fingerprint of Grana's data, to compare Supabase with
-- Neon line by line after a copy.
--
-- Comments in English per AGENTS.md.
--
-- Run it with psql against both databases (it detects which one it is on) and
-- diff the two outputs. `copy-from-supabase.sh` does exactly that. Read-only.
--
--   people|<count>|<md5 of id + email>          who has an account
--   table|<name>|<rows>|<md5 of the rows>        every table in `public`
--   balance|<account>|<currency>|<amount>        what each account shows today
--
-- Lines that start with `neon-only|` exist only on Neon and are left out of
-- the diff: they are checks of the copy itself.
--
-- The md5 is taken over `to_jsonb(row)`, which lists columns by name, so a
-- different column order between the two databases does not change it. The
-- time zone is fixed so timestamps print the same on both.
-- =============================================================================

\set QUIET on
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset footer off
SET TIME ZONE 'UTC';

SELECT to_regclass('neon_auth.user') IS NOT NULL AS is_neon \gset

-- Who has an account. On Supabase, the confirmed users of `auth.users`; on
-- Neon, `neon_auth."user"`. Same id and email on both is the point.
\if :is_neon
SELECT format('people|%s|%s', count(*), md5(coalesce(string_agg(id::text || ' ' || lower(email), E'\n' ORDER BY id), '')))
FROM neon_auth."user";
\else
SELECT format('people|%s|%s', count(*), md5(coalesce(string_agg(id::text || ' ' || lower(email), E'\n' ORDER BY id), '')))
FROM auth.users
WHERE deleted_at IS NULL AND NOT is_anonymous;
\endif

-- Every table in `public`, catalog included: a catalog that changed in
-- Supabase after 0002 was written shows up here.
CREATE TEMP TABLE verify_copy_tables (name text, rows bigint, digest text);
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename LOOP
    EXECUTE format(
      'INSERT INTO verify_copy_tables
       SELECT %L, count(*), md5(coalesce(string_agg(to_jsonb(r)::text, E''\n'' ORDER BY to_jsonb(r)::text), ''''))
       FROM public.%I r', t, t);
  END LOOP;
END $$;
SELECT format('table|%s|%s|%s', name, rows, digest) FROM verify_copy_tables ORDER BY name;

-- The number each person sees: initial balance plus movements, per account and
-- currency, cut at today in Argentina. Read through the app's own function, as
-- the table owner, so no one's session is needed.
SELECT format('balance|%s|%s|%s', ac.account_id, ac.currency_code, ac.initial_balance + coalesce(s.net, 0))
FROM public.account_currencies ac
LEFT JOIN public.get_account_balance_sums(
  (SELECT array_agg(id) FROM public.accounts),
  (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
) s ON s.account_id = ac.account_id AND s.currency_code = ac.currency_code
ORDER BY ac.account_id, ac.currency_code;

-- A copied account must have no password until its owner picks one through
-- «olvidé mi contraseña»: a Supabase password hash breaks Neon's sign-in.
\if :is_neon
SELECT format('neon-only|accounts with a password|%s', count(*))
FROM neon_auth.account;
SELECT format('neon-only|disabled triggers in public|%s', count(*))
FROM pg_trigger tg
JOIN pg_class c ON c.oid = tg.tgrelid
WHERE c.relnamespace = 'public'::regnamespace
  AND NOT tg.tgisinternal
  AND tg.tgenabled = 'D';
\endif
