-- =============================================================================
-- reset-people.sql — leave a Neon branch as 0001 + 0002 left it: the schema and
-- the catalog, and no people.
--
-- Comments in English per AGENTS.md.
--
-- WHAT IT DELETES: every account in `neon_auth` (users, their sign-in methods,
-- sessions and pending codes) and every row a person or a household owns in
-- `public` — accounts, movements, cards, recurrences, savings, households,
-- profiles, and the categories, subcategories and institutions people created.
--
-- WHAT IT KEEPS: the catalog from 0002 (currencies, card networks, and the
-- system institutions, categories and subcategories: the rows with no owner),
-- and Neon's own sign-in configuration (`neon_auth.jwks`, `project_config`).
--
-- WHEN: before a copy from Supabase, so the copy lands on an empty branch, and
-- after a rehearsal, to start over. There is no undo: on a branch somebody
-- uses, take a Neon snapshot first.
--
-- HOW: psql with ON_ERROR_STOP against the branch's connection string, or the
-- SQL Editor of that branch. One transaction: if any step fails, nothing is
-- deleted. The last block refuses to commit if anything is left over.
-- =============================================================================

BEGIN;

-- Everything that only people own. TRUNCATE skips the row triggers, which
-- would otherwise refuse deletions the app never makes (a paid statement, a
-- completed settlement). `household` stays out: the catalog tables reference
-- it, so it is emptied below with DELETE once their household rows are gone.
TRUNCATE
  public.account_currencies,
  public.accounts,
  public.availability_reserve,
  public.card_periods,
  public.household_invite,
  public.household_member,
  public.period_payment_charges,
  public.period_payments,
  public.profiles,
  public.recurrence_instances,
  public.recurrence_pauses,
  public.recurrence_schedule_versions,
  public.recurrence_suggestion_dismissals,
  public.recurrences,
  public.savings_purpose,
  public.savings_purpose_allocation,
  public.settlement,
  public.shared_expense_split,
  public.transactions,
  public.user_guidance_events;

-- The catalog tables mix system rows (no owner) with people's own rows.
DELETE FROM public.subcategories WHERE user_id IS NOT NULL OR household_id IS NOT NULL;
DELETE FROM public.categories WHERE user_id IS NOT NULL OR household_id IS NOT NULL;
DELETE FROM public.institutions WHERE user_id IS NOT NULL;
DELETE FROM public.household;

-- The people themselves.
DELETE FROM neon_auth.verification;
DELETE FROM neon_auth.session;
DELETE FROM neon_auth.account;
DELETE FROM neon_auth."user";

DO $$
DECLARE
  leftover text;
BEGIN
  SELECT string_agg(format('%s=%s', t, n), ', ') INTO leftover
  FROM (
    SELECT 'neon_auth.user' AS t, (SELECT count(*) FROM neon_auth."user") AS n
    UNION ALL SELECT 'accounts', (SELECT count(*) FROM public.accounts)
    UNION ALL SELECT 'transactions', (SELECT count(*) FROM public.transactions)
    UNION ALL SELECT 'profiles', (SELECT count(*) FROM public.profiles)
    UNION ALL SELECT 'household', (SELECT count(*) FROM public.household)
    UNION ALL SELECT 'own categories', (SELECT count(*) FROM public.categories WHERE user_id IS NOT NULL OR household_id IS NOT NULL)
    UNION ALL SELECT 'own subcategories', (SELECT count(*) FROM public.subcategories WHERE user_id IS NOT NULL OR household_id IS NOT NULL)
    UNION ALL SELECT 'own institutions', (SELECT count(*) FROM public.institutions WHERE user_id IS NOT NULL)
  ) counts
  WHERE n > 0;

  IF leftover IS NOT NULL THEN
    RAISE EXCEPTION 'reset-people: rows left over (%)', leftover;
  END IF;

  RAISE NOTICE 'reset-people: no people left. Catalog: % currencies, % card networks, % institutions, % categories, % subcategories',
    (SELECT count(*) FROM public.currencies),
    (SELECT count(*) FROM public.card_networks),
    (SELECT count(*) FROM public.institutions),
    (SELECT count(*) FROM public.categories),
    (SELECT count(*) FROM public.subcategories);
END $$;

COMMIT;
