-- =============================================================================
-- 0003_refuse_unread_pass.sql — a signed-in request the database has not
-- recognised yet is refused, never answered as nobody.
--
-- Comments in English per AGENTS.md.
--
-- WHY. Neon's Data API accepts a valid pass, switches to `authenticated` and
-- answers 200, but on the first request (sometimes the first few) served over a
-- NEW backend connection `auth.uid()` is null inside Postgres. Row-level
-- security then hides every row and refuses every insert, and the functions
-- that guard on `auth.uid() is null` return their quiet null — no error
-- anywhere. A person with data would see a balance of $0, or a first sign-in
-- whose profile and Billetera fail to be created. It happens most after the
-- database wakes from its 5-minute sleep, but also while awake, whenever a
-- burst of requests makes the Data API open a fresh connection. Found by
-- Pinpoint (#315) and seen in Grana's first sign-in test on `development`.
--
-- WHAT. `current_user_id()` raises PT503 («send the request again») when the
-- caller is `authenticated` and no id was read. PostgREST turns it into HTTP
-- 503 with `"code": "PT503"`, the whole request is rolled back (so resending a
-- write is safe), and the client of `@grana/backend` resends it every second for
-- up to ten. Then every policy and every function that read `auth.uid()` is
-- rewritten to call `current_user_id()` instead, so all of them refuse.
--
-- THE RULE THIS LEAVES. Nothing in `public` reads `auth.uid()` except
-- `current_user_id()` itself. A new policy or function that calls `auth.uid()`
-- directly reopens the hole for its table: call `public.current_user_id()`.
-- The last block of this file and `database/validate_schema.sql` check it.
--
-- Callers that are not `authenticated` (the owner in the SQL Editor, a script)
-- still get null, as before: the refusal is only for signed-in requests, and
-- the anonymous role cannot execute any of these functions anyway.
--
-- Run it once, after 0002, from the SQL Editor of the target branch. Then press
-- «Refresh schema cache» on the Data API page.
-- =============================================================================

BEGIN;

-- ── 1. The one place that reads who is calling ──────────────────────────────

CREATE OR REPLACE FUNCTION public.current_user_id() RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  id uuid := auth.uid();
begin
  if id is null and current_setting('role', true) = 'authenticated' then
    raise exception 'The database has not read this request''s pass yet.'
      using errcode = 'PT503', hint = 'Send the request again.';
  end if;
  return id;
end;
$$;

REVOKE ALL ON FUNCTION public.current_user_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_id() TO authenticated;

-- ── 2. Every policy reads it through current_user_id() ──────────────────────
-- Rewritten from the catalog rather than retyped: 69 policies, and the
-- expressions stay exactly what 0001 declared apart from the one call.

DO $$
declare
  p record;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (qual like '%auth.uid()%' or with_check like '%auth.uid()%')
  loop
    stmt := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    if p.qual is not null then
      stmt := stmt || ' USING (' || replace(p.qual, 'auth.uid()', 'public.current_user_id()') || ')';
    end if;
    if p.with_check is not null then
      stmt := stmt || ' WITH CHECK ('
        || replace(p.with_check, 'auth.uid()', 'public.current_user_id()') || ')';
    end if;
    execute stmt;
  end loop;
end;
$$;

-- ── 3. Every function too ────────────────────────────────────────────────────
-- The SECURITY DEFINER functions that called auth.uid() themselves (household
-- membership, settlements, card payments, the bootstrap…). Their definition is
-- reissued with the one call swapped; signature, owner and grants are kept.

DO $$
declare
  f record;
begin
  for f in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname <> 'current_user_id'
      and p.prosrc like '%auth.uid()%'
  loop
    execute replace(pg_get_functiondef(f.oid), 'auth.uid()', 'public.current_user_id()');
  end loop;
end;
$$;

-- ── 4. Nothing is left reading auth.uid() directly ──────────────────────────

DO $$
declare
  left_over text;
begin
  select string_agg(tablename || '.' || policyname, ', ') into left_over
  from pg_policies
  where schemaname = 'public'
    and (qual like '%auth.uid()%' or with_check like '%auth.uid()%');
  if left_over is not null then
    raise exception 'Policies still reading auth.uid(): %', left_over;
  end if;

  select string_agg(p.proname, ', ') into left_over
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname <> 'current_user_id'
    and p.prosrc like '%auth.uid()%';
  if left_over is not null then
    raise exception 'Functions still reading auth.uid(): %', left_over;
  end if;
end;
$$;

COMMIT;
