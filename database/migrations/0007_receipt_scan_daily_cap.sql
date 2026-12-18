-- =============================================================================
-- 0007_receipt_scan_daily_cap.sql — the receipt reader serves a signed-in person
-- at most 5 times a day, counted here.
--
-- Comments in English per AGENTS.md.
--
-- WHY. The receipt-reader service used to trust a fixed key that shipped inside
-- the native app. It now trusts the person's Grana session instead (change
-- `receipt-scan-session-auth`, spec `receipt-scan`): for each read it calls
-- `claim_receipt_scan()` on this branch's Data API WITH THE PERSON'S PASS. The
-- Data API checks the pass (signature, expiry, branch) before this function
-- runs, so one call both authenticates the request and spends one read.
--
-- WHAT.
--   · `receipt_scan_usage`: one row per person and Argentine day. A person may
--     read their own rows; nobody writes them except the function below.
--   · `claim_receipt_scan()`: adds one read for the caller today and answers
--     whether it fit under the cap. Over the cap it changes nothing and answers
--     false. The cap (5) lives here and nowhere else.
--
-- THE DAY. Taken from the clock in Argentina's zone, NOT from a parameter. That
-- departs on purpose from the «today is injected» rule: a quota cannot trust a
-- date the client sends, or changing it would reset the count. The zone is
-- written into the expression, so the database's UTC clock does not move the
-- boundary.
--
-- Run it once, after 0004, from the SQL Editor of the target branch. Then press
-- «Refresh schema cache» on the Data API page.
-- =============================================================================

BEGIN;

CREATE TABLE public.receipt_scan_usage (
    user_id uuid NOT NULL,
    day date NOT NULL,
    reads integer NOT NULL,
    CONSTRAINT receipt_scan_usage_pkey PRIMARY KEY (user_id, day),
    CONSTRAINT receipt_scan_usage_reads_check CHECK (reads BETWEEN 1 AND 5)
);

ALTER TABLE public.receipt_scan_usage ENABLE ROW LEVEL SECURITY;

-- Read-only for the owner. Every write goes through claim_receipt_scan().
CREATE POLICY receipt_scan_usage_select_own ON public.receipt_scan_usage
    FOR SELECT TO authenticated
    USING (user_id = public.current_user_id());

GRANT SELECT ON TABLE public.receipt_scan_usage TO authenticated;

CREATE FUNCTION public.claim_receipt_scan() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  caller uuid := public.current_user_id();
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  claimed boolean;
begin
  if caller is null then
    raise exception 'claim_receipt_scan needs a signed-in caller'
      using errcode = '42501';
  end if;

  -- Atomic: the conflicting row is locked, so two reads at the same moment
  -- cannot both take the fifth slot. Over the cap the WHERE skips the update,
  -- nothing is returned and `claimed` stays null.
  insert into public.receipt_scan_usage as u (user_id, day, reads)
  values (caller, today, 1)
  on conflict (user_id, day) do update
    set reads = u.reads + 1
    where u.reads < 5
  returning true into claimed;

  return coalesce(claimed, false);
end;
$$;

REVOKE ALL ON FUNCTION public.claim_receipt_scan() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_receipt_scan() TO authenticated;

COMMIT;
