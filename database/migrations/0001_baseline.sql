-- =============================================================================
-- 0001_baseline.sql — the whole `public` schema of Grana, as it starts on Neon.
--
-- Comments in English per AGENTS.md.
--
-- WHERE IT COMES FROM. `pg_dump --schema-only --schema=public --no-owner` of the
-- Supabase project on 2026-12-08 (change `move-to-neon`), after migration 0079.
-- The 78 Supabase migrations that built it live in
-- `database/history/supabase-migrations/` and were never applied to Neon; read
-- them for WHY a rule exists, read this file for WHAT the database has.
--
-- WHAT WAS CHANGED FROM THE DUMP, and nothing else:
--   1. Every foreign key to the Supabase users table points to `neon_auth."user"(id)`, with
--      the same ON DELETE rule. A person is still the same UUID.
--   2. `handle_new_user` and `handle_new_user_default_account` are gone: they
--      were triggers on the Supabase users table, and Neon allows no trigger on
--      `neon_auth."user"`. `ensure_user_bootstrap()` (end of file) replaces
--      both; web and native call it after every successful sign-in.
--   3. The seven SECURITY INVOKER functions that called `auth.uid()` call
--      `current_user_id()` instead (defined below). On Neon `authenticated` has
--      no USAGE on schema `auth`, so `auth.uid()` only works where the caller is
--      a definer: policies and SECURITY DEFINER functions keep using it.
--   4. The permissions are rewritten, not translated (end of file). Supabase
--      granted everything to its three API roles; Neon
--      grants nothing, so each table and function gets its grant here.
--
-- Run it once, on an empty `public`, from the SQL Editor of the target branch.
-- Then press «Refresh schema cache» on the Data API page.
-- =============================================================================

BEGIN;

SET check_function_bodies = false;
SET client_min_messages = warning;
SELECT pg_catalog.set_config('search_path', '', false);

-- ── auth.uid() for invoker functions ────────────────────────────────────────
-- A definer wrapper: it runs as its owner, who can read schema `auth`, and
-- returns the id of whoever is calling. Only signed-in requests may call it.

CREATE FUNCTION public.current_user_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$ select auth.uid() $$;

REVOKE ALL ON FUNCTION public.current_user_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_id() TO authenticated;

--
-- Name: account_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.account_type AS ENUM (
    'cash',
    'bank',
    'credit'
);

--
-- Name: transaction_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.transaction_type AS ENUM (
    'income',
    'expense',
    'transfer',
    'adjustment',
    'exchange',
    'reimbursement',
    'settlement'
);

--
-- Name: assert_purpose_allocation_fits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assert_purpose_allocation_fits() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_user     uuid;
  v_currency text;
  v_reserved numeric;
  v_alloc    numeric;
  v_negative record;
begin
  v_user     := coalesce(new.user_id, old.user_id);
  v_currency := coalesce(new.currency_code, old.currency_code);

  select coalesce(sum(r.amount), 0)
    into v_reserved
    from public.availability_reserve r
   where r.user_id = v_user
     and r.currency_code = v_currency;

  select coalesce(sum(a.amount), 0)
    into v_alloc
    from public.savings_purpose_allocation a
   where a.user_id = v_user
     and a.currency_code = v_currency;

  if v_alloc > v_reserved then
    raise exception
      'allocation_exceeds_reserved: en % hay % guardado y % repartido entre propósitos.',
      v_currency, v_reserved, v_alloc
      using errcode = 'check_violation';
  end if;

  select a.purpose_id, sum(a.amount) as total
    into v_negative
    from public.savings_purpose_allocation a
   where a.user_id = v_user
     and a.currency_code = v_currency
   group by a.purpose_id
  having sum(a.amount) < 0
   limit 1;

  if found then
    raise exception
      'purpose_allocation_negative: el propósito % quedaría en % en %.',
      v_negative.purpose_id, v_negative.total, v_currency
      using errcode = 'check_violation';
  end if;

  return null;
end;
$$;

--
-- Name: FUNCTION assert_purpose_allocation_fits(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.assert_purpose_allocation_fits() IS 'Invariante del reparto: lo apartado nunca supera lo guardado, y ningún propósito queda negativo. Se dispara desde las DOS tablas porque las dos lo pueden romper — apartar de más por arriba, volver a usar lo repartido por abajo.';

--
-- Name: card_period_pending(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.card_period_pending(p_period_id uuid) RETURNS TABLE(currency_code text, total numeric, paid numeric, pending numeric)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  with currencies(code) as (
    values ('ARS'), ('USD')
  ),
  -- Una pata legacy no sabe qué imputó: satura el resumen y se lee como saldo total.
  legacy as (
    select exists (
      select 1 from public.period_payments pp
       where pp.period_id = p_period_id and pp.settlement_known = false
    ) as saturates
  ),
  consumos as (
    select c.code,
           coalesce(sum(
             case when t.type::text <> 'reimbursement' then abs(t.amount) else 0 end
           ), 0)::numeric(18,2) as charged,
           -- Solo el reintegro EN RESUMEN, recibido y no cancelado, descuenta. El
           -- `reimbursement_target='statement'` va explícito aunque hoy un reintegro
           -- 'account' no lleve `card_period_id`: esta función es la fuente central de
           -- la deuda y tiene que codificar la regla de dominio, no descansar en una
           -- convención de otra capa que nadie garantiza desde acá.
           coalesce(sum(
             case when t.type::text = 'reimbursement'
                   and t.reimbursement_target = 'statement'
                   and t.received_at is not null
                   and t.cancelled_at is null
                  then abs(t.amount) else 0 end
           ), 0)::numeric(18,2) as reimbursed
      from currencies c
      left join public.transactions t
        on t.card_period_id = p_period_id
       and t.currency_code = c.code
     group by c.code
  ),
  settled as (
    select c.code,
           coalesce(sum(pp.settles_amount), 0)::numeric(18,2) as paid
      from currencies c
      left join public.period_payments pp
        on pp.period_id = p_period_id
       and pp.settles_currency = c.code
       and pp.settlement_known
     group by c.code
  )
  select
    co.code,
    (co.charged - co.reimbursed)::numeric(18,2) as total,
    case when l.saturates then (co.charged - co.reimbursed) else se.paid end::numeric(18,2) as paid,
    case when l.saturates then 0::numeric(18,2)
         else (co.charged - co.reimbursed - se.paid)::numeric(18,2) end as pending
  from consumos co
  join settled se on se.code = co.code
  cross join legacy l
  order by co.code;
$$;

--
-- Name: confirm_running_cycle(uuid, date, date, jsonb, date, date, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.confirm_running_cycle(p_period_id uuid, p_next_end_date date, p_next_due_date date, p_plan jsonb, p_projected_end date, p_projected_due date, p_expected jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid        uuid := auth.uid();
  v_period     record;
  v_owner      uuid;
  v_next       record;
  -- uuid suelto, NO un record: en plpgsql leer un record nunca asignado tira
  -- "record is not assigned yet" en vez de dar null, y P(n+2) puede no existir.
  v_next_next_id uuid;
  v_new_start  date := p_next_end_date + 1;
  v_next_id    uuid;
  v_eager_id   uuid;
  v_op         text := coalesce(p_plan ->> 'next_next_op', 'none');
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select cp.id, cp.account_id, cp.start_date, cp.end_date
    into v_period
    from public.card_periods cp
   where cp.id = p_period_id
     for update;
  if not found then
    raise exception 'period_not_found';
  end if;

  select a.user_id into v_owner from public.accounts a where a.id = v_period.account_id;
  if v_owner is distinct from v_uid then
    raise exception 'not_owner';
  end if;

  -- Ya hubo un primer pago: la confirmación es un hecho del primer pago y no se repite.
  if exists (select 1 from public.period_payments pp where pp.period_id = p_period_id) then
    return jsonb_build_object('status', 'noop', 'reason', 'already_has_payments');
  end if;

  -- ── Revalidación de anclajes ──────────────────────────────────────────────
  -- El plan se calculó sobre una lectura previa. Si el estado cambió, aplicarlo pisaría
  -- con datos viejos: mejor fallar y que la app relea.
  if v_period.end_date is distinct from (p_expected ->> 'paid_end_date')::date then
    raise exception 'running_cycle_state_changed';
  end if;

  if (p_expected ->> 'next_period_id') is not null then
    select cp.id, cp.start_date, cp.end_date, cp.due_date
      into v_next
      from public.card_periods cp
     where cp.id = (p_expected ->> 'next_period_id')::uuid
       and cp.account_id = v_period.account_id;
    if not found
       or v_next.end_date is distinct from (p_expected ->> 'next_end_date')::date
       or v_next.due_date is distinct from (p_expected ->> 'next_due_date')::date then
      raise exception 'running_cycle_state_changed';
    end if;
    v_next_id := v_next.id;
  end if;

  if (p_expected ->> 'next_next_id') is not null then
    -- No alcanza con que exista: `planRunningCycleConfirmation` decidió qué hacer con
    -- P(n+2) mirando sus fechas, si era estimado, si tenía pago y si tenía consumos. Un
    -- plan de 'reproject' se calculó sobre un "estimado pelado y vacío", y aplicarlo
    -- sobre un período que mientras tanto recibió consumos o dejó de ser estimado
    -- pisaría datos reales. Todos esos anclajes se revalidan.
    select cp.id into v_next_next_id
      from public.card_periods cp
     where cp.id = (p_expected ->> 'next_next_id')::uuid
       and cp.account_id = v_period.account_id
       and cp.start_date = (p_expected ->> 'next_next_start_date')::date
       and cp.end_date   = (p_expected ->> 'next_next_end_date')::date
       and cp.is_estimated = (p_expected ->> 'next_next_is_estimated')::boolean
       and exists (select 1 from public.period_payments pp where pp.period_id = cp.id)
           = (p_expected ->> 'next_next_has_payments')::boolean
       and exists (select 1 from public.transactions t where t.card_period_id = cp.id)
           = (p_expected ->> 'next_next_has_transactions')::boolean;
    if v_next_next_id is null then
      raise exception 'running_cycle_state_changed';
    end if;
  end if;

  -- ── El plan, ejecutado ────────────────────────────────────────────────────

  -- Borde legacy: no hay fila para el ciclo en curso, se crea ya confirmada.
  if coalesce((p_plan ->> 'create_confirmed_next')::boolean, false) then
    insert into public.card_periods (account_id, start_date, end_date, due_date, is_estimated)
    values (v_period.account_id, v_period.end_date + 1, p_next_end_date, p_next_due_date, false)
    on conflict (account_id, start_date) do update
      set end_date = excluded.end_date,
          due_date = excluded.due_date,
          is_estimated = false
    returning id into v_next_id;
  end if;

  if v_next_next_id is not null and v_op <> 'none' then
    if v_op = 'reproject' then
      -- El cierre confirmado se comía un P(n+2) estimado y vacío: se re-proyecta en vez
      -- de rechazar.
      update public.card_periods
         set start_date = v_new_start,
             end_date   = p_projected_end,
             due_date   = p_projected_due
       where id = v_next_next_id;
    else
      if v_op = 'shift_extend' then
        -- Días que ahora cubre el ciclo en curso: sus consumos vuelven de P(n+2).
        update public.transactions
           set card_period_id = v_next_id
         where card_period_id = v_next_next_id
           and date <= p_next_end_date;
      else
        -- Se achicó: los consumos posteriores al cierre real son de P(n+2).
        update public.transactions
           set card_period_id = v_next_next_id
         where card_period_id = v_next_id
           and date > p_next_end_date;
      end if;

      update public.card_periods set start_date = v_new_start where id = v_next_next_id;
    end if;
  end if;

  -- Confirmación del ciclo en curso con las fechas del resumen en mano.
  if not coalesce((p_plan ->> 'create_confirmed_next')::boolean, false) and v_next_id is not null then
    update public.card_periods
       set end_date = p_next_end_date,
           due_date = p_next_due_date,
           is_estimated = false
     where id = v_next_id;
  end if;

  -- Invariante eager: siempre hay un estimado después del ciclo en curso, así que el
  -- "Próximo" del timeline nunca desaparece y los consumos posteriores tienen dónde caer.
  if coalesce((p_plan ->> 'create_eager_estimated')::boolean, false) then
    insert into public.card_periods (account_id, start_date, end_date, due_date, is_estimated)
    values (v_period.account_id, v_new_start, p_projected_end, p_projected_due, true)
    on conflict (account_id, start_date) do update
      set end_date = excluded.end_date,
          due_date = excluded.due_date
    returning id into v_eager_id;

    if coalesce((p_plan ->> 'reassign_shrunk_tail_to_eager')::boolean, false) and v_next_id is not null then
      update public.transactions
         set card_period_id = v_eager_id
       where card_period_id = v_next_id
         and date > p_next_end_date;
    end if;
  end if;

  return jsonb_build_object(
    'status', 'applied',
    'running_period_id', v_next_id,
    'eager_period_id', v_eager_id
  );
end;
$$;

--
-- Name: confirm_settlement(uuid, uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.confirm_settlement(p_settlement_id uuid, p_account_id uuid, p_date date) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid         uuid := auth.uid();
  v_receiver_id uuid;
  v_status      text;
  v_amount      numeric(18,2);
  v_currency    text;
  v_mov_id      uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Scalar SELECT INTO (no rowtype variable; see join_household_by_code).
  select receiver_id, status, amount, currency_code
    into v_receiver_id, v_status, v_amount, v_currency
    from public.settlement where id = p_settlement_id;
  if not found then
    raise exception 'settlement_not_found';
  end if;
  if v_receiver_id <> v_uid then
    raise exception 'not_receiver';
  end if;
  if v_status <> 'pending_receipt' then
    raise exception 'already_completed';
  end if;
  if not exists (select 1 from public.accounts where id = p_account_id and user_id = v_uid) then
    raise exception 'account_not_owned';
  end if;

  -- Receiver leg: a settlement-type movement that credits the receiver's account.
  insert into public.transactions (
    user_id, account_id, type, settlement_direction,
    amount, currency_code, date, category_id
  ) values (
    v_uid, p_account_id, 'settlement', 'in',
    v_amount, v_currency, p_date, null
  )
  returning id into v_mov_id;

  update public.settlement
     set receiver_movement_id = v_mov_id,
         status               = 'completed',
         resolved_at          = now()
   where id = p_settlement_id;
end;
$$;

--
-- Name: delete_movement_unlinking_seed(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_movement_unlinking_seed(p_transaction_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_rule  public.recurrences;
  v_today DATE := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  -- No status filter, matching the client-side guard: RESTRICT blocks the DELETE
  -- for ANY rule still holding the link, a soft-deleted one included.
  select * into v_rule
    from public.recurrences
   where created_from_transaction_id = p_transaction_id
     and user_id = public.current_user_id();

  if found then
    update public.recurrences
       set created_from_transaction_id = null,
           -- The legacy cursor is nulled alongside, as the client did, only for
           -- the repair case. Nothing reads it; it goes with migration C.
           last_generated_date = case
             when v_rule.status <> 'deleted' and v_rule.seed_occurrence_date > v_today
               then null
             else v_rule.last_generated_date
           end,
           reconstruct_from = case
             when v_rule.status <> 'deleted' and v_rule.seed_occurrence_date > v_today
               then v_rule.seed_occurrence_date - 1
             else v_rule.reconstruct_from
           end
     where id = v_rule.id
       and user_id = public.current_user_id();
  end if;

  -- Same DELETE the client issued. Every guard on `transactions` — the temporal
  -- one that raises GRN01, the cascades, the FKs — fires here exactly as it did,
  -- and now inside the same transaction as the writes above.
  delete from public.transactions
   where id = p_transaction_id
     and user_id = public.current_user_id();
end $$;

--
-- Name: detach_household_classifications(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.detach_household_classifications(p_household_id uuid) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_uid     uuid := public.current_user_id();
  v_cat     record;
  v_sub     record;
  v_new_cat uuid;
  v_new_sub uuid;
  v_canon   text;
  v_n       int;
  v_copied  int := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_household_member(p_household_id) then
    raise exception 'not_member';
  end if;

  -- Categorías del hogar que el que sale referencia desde filas propias no
  -- compartidas, directamente o a través de una subcategoría del hogar.
  for v_cat in
    with refs as (
      select t.category_id, t.subcategory_id
        from public.transactions t
       where t.user_id = v_uid and not t.is_shared
      union
      select r.category_id, r.subcategory_id
        from public.recurrences r
       where r.user_id = v_uid and r.household_id is null
      union
      select ri.category_id, ri.subcategory_id
        from public.recurrence_instances ri
        join public.recurrences r on r.id = ri.recurrence_id
       where ri.user_id = v_uid and r.household_id is null
    )
    select c.*
      from public.categories c
     where c.household_id = p_household_id
       and (
         c.id in (select category_id from refs where category_id is not null)
         or c.id in (
           select s.category_id from public.subcategories s
            where s.household_id = p_household_id
              and s.id in (select subcategory_id from refs where subcategory_id is not null)
         )
       )
     order by c.name
  loop
    v_canon := v_cat.canonical_name;
    v_n := 0;
    while exists (
      select 1 from public.categories
       where user_id = v_uid and household_id is null and canonical_name = v_canon
    ) loop
      v_n := v_n + 1;
      v_canon := v_cat.canonical_name || '-hogar' || case when v_n > 1 then '-' || v_n else '' end;
    end loop;

    insert into public.categories (user_id, household_id, name, canonical_name, icon, color, type, is_active)
    values (v_uid, null, v_cat.name, v_canon, v_cat.icon, v_cat.color, v_cat.type, v_cat.is_active)
    returning id into v_new_cat;
    v_copied := v_copied + 1;

    -- Subcategorías del hogar bajo esta categoría que el que sale referencia.
    for v_sub in
      select s.*
        from public.subcategories s
       where s.category_id = v_cat.id and s.household_id = p_household_id
         and (
           exists (select 1 from public.transactions t
                    where t.user_id = v_uid and not t.is_shared and t.subcategory_id = s.id)
           or exists (select 1 from public.recurrences r
                       where r.user_id = v_uid and r.household_id is null and r.subcategory_id = s.id)
           or exists (select 1 from public.recurrence_instances ri
                       join public.recurrences r on r.id = ri.recurrence_id
                      where ri.user_id = v_uid and r.household_id is null and ri.subcategory_id = s.id)
         )
    loop
      -- La copia cuelga de una categoría nueva: no hay con qué colisionar.
      insert into public.subcategories (category_id, user_id, household_id, name, canonical_name, is_active)
      values (v_new_cat, v_uid, null, v_sub.name, v_sub.canonical_name, v_sub.is_active)
      returning id into v_new_sub;

      update public.transactions set subcategory_id = v_new_sub
       where user_id = v_uid and not is_shared and subcategory_id = v_sub.id;
      update public.recurrences set subcategory_id = v_new_sub
       where user_id = v_uid and household_id is null and subcategory_id = v_sub.id;
      update public.recurrence_instances ri set subcategory_id = v_new_sub
        from public.recurrences r
       where r.id = ri.recurrence_id and ri.user_id = v_uid and r.household_id is null
         and ri.subcategory_id = v_sub.id;
    end loop;

    update public.transactions set category_id = v_new_cat
     where user_id = v_uid and not is_shared and category_id = v_cat.id;
    update public.recurrences set category_id = v_new_cat
     where user_id = v_uid and household_id is null and category_id = v_cat.id;
    update public.recurrence_instances ri set category_id = v_new_cat
      from public.recurrences r
     where r.id = ri.recurrence_id and ri.user_id = v_uid and r.household_id is null
       and ri.category_id = v_cat.id;
  end loop;

  -- Subcategorías del hogar bajo una categoría que NO es del hogar (del
  -- sistema): la copia queda bajo la misma categoría, como propia.
  for v_sub in
    select s.*
      from public.subcategories s
      join public.categories c on c.id = s.category_id
     where s.household_id = p_household_id
       and c.household_id is distinct from p_household_id
       and (
         exists (select 1 from public.transactions t
                  where t.user_id = v_uid and not t.is_shared and t.subcategory_id = s.id)
         or exists (select 1 from public.recurrences r
                     where r.user_id = v_uid and r.household_id is null and r.subcategory_id = s.id)
         or exists (select 1 from public.recurrence_instances ri
                     join public.recurrences r on r.id = ri.recurrence_id
                    where ri.user_id = v_uid and r.household_id is null and ri.subcategory_id = s.id)
       )
     order by s.name
  loop
    v_canon := v_sub.canonical_name;
    v_n := 0;
    while exists (
      select 1 from public.subcategories
       where category_id = v_sub.category_id and canonical_name = v_canon
    ) loop
      v_n := v_n + 1;
      v_canon := v_sub.canonical_name || '-hogar' || case when v_n > 1 then '-' || v_n else '' end;
    end loop;

    insert into public.subcategories (category_id, user_id, household_id, name, canonical_name, is_active)
    values (v_sub.category_id, v_uid, null, v_sub.name, v_canon, v_sub.is_active)
    returning id into v_new_sub;

    update public.transactions set subcategory_id = v_new_sub
     where user_id = v_uid and not is_shared and subcategory_id = v_sub.id;
    update public.recurrences set subcategory_id = v_new_sub
     where user_id = v_uid and household_id is null and subcategory_id = v_sub.id;
    update public.recurrence_instances ri set subcategory_id = v_new_sub
      from public.recurrences r
     where r.id = ri.recurrence_id and ri.user_id = v_uid and r.household_id is null
       and ri.subcategory_id = v_sub.id;
  end loop;

  return v_copied;
end;
$$;

--
-- Name: fn_institution_custom_defaults(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_institution_custom_defaults() RETURNS trigger
    LANGUAGE plpgsql
    AS $_$
  begin
    if new.user_id is not null then
      -- Trim + length check on name.
      new.name := trim(new.name);
      if length(new.name) < 1 or length(new.name) > 50 then
        raise exception 'institutions.name must be 1-50 characters after trim';
      end if;

      -- Derive slug from name: lowercase, non-alphanumeric → '-', trim leading/trailing '-'.
      new.slug := trim(both '-' from regexp_replace(lower(new.name), '[^a-z0-9]+', '-', 'g'));
      if length(new.slug) = 0 then
        raise exception 'institutions.name produces an empty slug; use alphanumeric characters';
      end if;

      -- brand_color must be #RRGGBB.
      if new.brand_color is null or new.brand_color !~ '^#[0-9a-fA-F]{6}$' then
        raise exception 'institutions.brand_color must match #RRGGBB';
      end if;

      -- icon_type must be one of the curated values.
      if new.icon_type is null or new.icon_type not in ('bank', 'wallet') then
        raise exception 'institutions.icon_type must be bank or wallet';
      end if;

      -- Custom rows are always active; soft-delete is out of scope here.
      new.is_active := true;

      -- country is harmless to leave at its default, but force AR for now to
      -- avoid spurious values until a future change explicitly opens it.
      if new.country is null then
        new.country := 'AR';
      end if;
    end if;
    return new;
  end;
  $_$;

--
-- Name: get_account_balance_sums(uuid[], date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_account_balance_sums(p_account_ids uuid[] DEFAULT NULL::uuid[], p_today date DEFAULT NULL::date) RETURNS TABLE(account_id uuid, currency_code text, net numeric)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
with scope as (
  select a.id
  from public.accounts a
  where case
          when p_account_ids is null then a.id in (select public.get_owned_account_ids())
          else a.id = any(p_account_ids)
        end
),
tx as (
  select t.*
  from public.transactions t
  where t.status is null
    -- Corte temporal: una fila futura existe pero no aporta al saldo hasta que
    -- su fecha llegue. El "hoy" default usa el timezone financiero AR explícito.
    and t.date <= coalesce(
      p_today,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date
    )
    and (
      t.account_id in (select s.id from scope s)
      or t.transfer_destination_account_id in (select s.id from scope s)
    )
),
legs as (
  -- Pata origen (la cuenta que registra el movimiento).
  select
    t.account_id                          as account_id,
    t.currency_code                       as currency_code,
    case t.type::text
      when 'income'     then  t.amount
      when 'expense'    then -t.amount
      when 'transfer'   then -t.amount
      when 'exchange'   then -t.amount
      when 'adjustment' then  t.amount
      when 'reimbursement' then
        case
          when t.reimbursement_target = 'account'
           and t.received_at is not null
           and t.cancelled_at is null
          then t.amount
          else 0
        end
      when 'settlement' then
        case t.settlement_direction
          when 'out' then -t.amount
          when 'in'  then  t.amount
          else 0
        end
      else 0
    end                                   as net
  from tx t
  where t.account_id in (select s.id from scope s)

  union all

  -- Pata destino de una transferencia: misma moneda, mismo monto, signo opuesto.
  select
    t.transfer_destination_account_id,
    t.currency_code,
    t.amount
  from tx t
  where t.type::text = 'transfer'
    and t.transfer_destination_account_id in (select s.id from scope s)

  union all

  -- Pata destino de un cambio de moneda: OTRA moneda, OTRO monto.
  select
    t.transfer_destination_account_id,
    t.destination_currency,
    t.destination_amount
  from tx t
  where t.type::text = 'exchange'
    and t.transfer_destination_account_id in (select s.id from scope s)
    and t.destination_currency is not null
    and t.destination_amount is not null
)
select
  l.account_id,
  l.currency_code,
  sum(l.net)::numeric as net
from legs l
where l.account_id is not null
  and l.currency_code in ('ARS', 'USD')
group by l.account_id, l.currency_code
$$;

--
-- Name: FUNCTION get_account_balance_sums(p_account_ids uuid[], p_today date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_account_balance_sums(p_account_ids uuid[], p_today date) IS 'Neto por cuenta y moneda de las filas on-ledger con date <= hoy (timezone financiero AR, o p_today si se pasa), replicando las reglas de signo de calculateTransactionSums. p_account_ids NULL = las cuentas propias.';

--
-- Name: get_available_sums(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_available_sums(p_today date DEFAULT NULL::date) RETURNS TABLE(currency_code text, accounts_net numeric, reserved numeric, available numeric)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
with cut as (
  select coalesce(
    p_today,
    (now() at time zone 'America/Argentina/Buenos_Aires')::date
  ) as d
),
-- El neto de MOVIMIENTOS, cortado a la fecha. Definición normativa 0051/0052:
-- no se recompone acá, se compone con el sumando que le falta.
movements as (
  select b.currency_code as code, sum(b.net)::numeric as net
  from public.get_account_balance_sums(null, (select d from cut)) b
  group by b.currency_code
),
-- El SALDO INICIAL declarado de las cuentas propias. Es el otro sumando del
-- saldo de una cuenta, y es el que faltaba.
--
-- `initial_balance_date` respeta el mismo corte que todo lo demás: la plata que
-- el usuario dice haber tenido el día que creó la cuenta no es plata que tenía
-- un mes antes. La rama `is null` es defensiva —hoy la columna es NOT NULL— y
-- existe para espejar la regla del Hero, que trata la ausencia como «siempre
-- cuenta».
--
-- El `having` es la decisión de filas vacías documentada arriba.
initials as (
  select ac.currency_code as code, sum(ac.initial_balance)::numeric as net
  from public.account_currencies ac
  where ac.account_id in (select public.get_owned_account_ids())
    and ac.currency_code in ('ARS', 'USD')
    and (ac.initial_balance_date is null
         or ac.initial_balance_date <= (select d from cut))
  group by ac.currency_code
  having sum(ac.initial_balance) <> 0
),
reserves as (
  select r.currency_code as code, sum(r.amount)::numeric as reserved
  from public.availability_reserve r
  where r.date <= (select d from cut)
    and r.currency_code in ('ARS', 'USD')
  group by r.currency_code
),
codes as (
  select m.code from movements m
  union
  select i.code from initials i
  union
  select r.code from reserves r
)
-- Los ceros se escriben `0.00` y no `0`: los montos de plata son numeric(18,2) y
-- una columna que a veces vuelve con escala y a veces sin ella es una fuente de
-- comparaciones sorpresa aguas abajo.
select
  c.code                                                          as currency_code,
  (coalesce(m.net, 0.00) + coalesce(i.net, 0.00))::numeric        as accounts_net,
  coalesce(r.reserved, 0.00)::numeric                             as reserved,
  (coalesce(m.net, 0.00) + coalesce(i.net, 0.00)
     - coalesce(r.reserved, 0.00))::numeric                       as available
from codes c
left join movements m on m.code = c.code
left join initials  i on i.code = c.code
left join reserves  r on r.code = c.code
$$;

--
-- Name: FUNCTION get_available_sums(p_today date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_available_sums(p_today date) IS 'Definición normativa del disponible real, por moneda: (saldo inicial vigente + neto de movimientos) de las cuentas propias, menos lo reservado, cortado a hoy (timezone financiero AR, o p_today). Devuelve la resta YA HECHA. accounts_net debe coincidir con el total de cuentas del Hero para la misma fecha: el Hero suma el mismo inicial con la misma regla de initial_balance_date, y si los dos dejan de coincidir hay un bug (0060).';

--
-- Name: get_household_member_profiles(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_household_member_profiles() RETURNS TABLE(id uuid, full_name text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select p.id, p.full_name
    from public.profiles p
   where p.id in (
     select other.user_id
       from public.household_member self
       join public.household_member other
         on other.household_id = self.household_id
      where self.user_id = auth.uid()
   )
$$;

--
-- Name: FUNCTION get_household_member_profiles(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_household_member_profiles() IS 'Profiles de los miembros del hogar del invocante (incluido él mismo), acotados a (id, full_name). Reemplaza la policy "members read co-member profiles" de 0024, que otorgaba la fila entera — email incluido. El allowlist vive en la firma de retorno, no en el select del cliente.';

--
-- Name: get_movements_page(jsonb, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_movements_page(p_filters jsonb DEFAULT '{}'::jsonb, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS SETOF jsonb
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
with f as (
  select
    nullif(p_filters->>'from', '')::date       as date_from,
    nullif(p_filters->>'to', '')::date         as date_to,
    nullif(p_filters->>'categoryId', '')::uuid as category_id,
    nullif(p_filters->>'subcategoryId', '')    as subcategory_marker,
    nullif(p_filters->>'currency', '')         as currency,
    nullif(p_filters->>'accountId', '')::uuid  as account_id,
    nullif(p_filters->>'type', '')             as kind_filter,
    -- Pattern pre-escapado para ILIKE: el query del usuario es texto literal,
    -- no un patrón (paridad con String.includes del filtrado JS previo).
    case
      when nullif(trim(coalesce(p_filters->>'query', '')), '') is null then null
      else '%' || replace(replace(replace(
             trim(p_filters->>'query'), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    end                                        as text_pattern,
    (p_filters->>'amountMin')::numeric         as amount_min,
    (p_filters->>'amountMax')::numeric         as amount_max,
    coalesce((p_filters->>'excludeShared')::boolean, false) as exclude_shared,
    coalesce((p_filters->>'onlyShared')::boolean, false)    as only_shared
)
select
  to_jsonb(t) || jsonb_build_object(
    'category', case when c.id is null then null else jsonb_build_object(
      'id', c.id, 'name', c.name, 'canonical_name', c.canonical_name,
      'color', c.color, 'icon', c.icon, 'user_id', c.user_id
    ) end,
    'subcategory', case when s.id is null then null else jsonb_build_object(
      'id', s.id, 'name', s.name, 'canonical_name', s.canonical_name,
      'category_id', s.category_id, 'user_id', s.user_id
    ) end,
    'source_account', case when sa.id is null then null else jsonb_build_object(
      'id', sa.id, 'name', sa.name, 'type', sa.type,
      'institution', case when sai.id is null then null else jsonb_build_object('name', sai.name) end
    ) end,
    'destination_account', case when da.id is null then null else jsonb_build_object(
      'id', da.id, 'name', da.name, 'type', da.type,
      'institution', case when dai.id is null then null else jsonb_build_object('name', dai.name) end
    ) end,
    'period_payments', coalesce(pp.payments, '[]'::jsonb),
    'linked_expense', case
      when t.type::text = 'reimbursement' and le.id is not null then jsonb_build_object(
        'id', le.id, 'description', le.description, 'amount', le.amount,
        'currency_code', le.currency_code, 'date', le.date,
        'category', case when lc.id is null then null else jsonb_build_object(
          'id', lc.id, 'name', lc.name, 'canonical_name', lc.canonical_name,
          'color', lc.color, 'icon', lc.icon, 'user_id', lc.user_id
        ) end,
        'subcategory', case when ls.id is null then null else jsonb_build_object(
          'id', ls.id, 'name', ls.name, 'canonical_name', ls.canonical_name,
          'category_id', ls.category_id, 'user_id', ls.user_id
        ) end
      )
      else null
    end
  )
from f
join transactions t
  on t.parent_id is null
 -- isHistoryRow: solo reintegros RECIBIDOS pertenecen a la historia.
 and (t.type::text <> 'reimbursement'
      or (t.received_at is not null and t.cancelled_at is null))
 -- Toggle "mostrar compartidos" (OFF ⇒ excluye is_shared).
 and (not f.exclude_shared or not coalesce(t.is_shared, false))
 -- Filtro "solo compartidos" (ON ⇒ acota a is_shared).
 and (not f.only_shared or coalesce(t.is_shared, false))
 and (f.date_from is null or t.date >= f.date_from)
 and (f.date_to   is null or t.date <= f.date_to)
 and (f.category_id is null or t.category_id = f.category_id)
 and (f.subcategory_marker is null
      or (f.subcategory_marker = '__none__' and t.subcategory_id is null)
      or (f.subcategory_marker <> '__none__'
          and t.subcategory_id = f.subcategory_marker::uuid))
 and (f.currency is null or t.currency_code = f.currency)
 and (f.account_id is null
      or t.account_id = f.account_id
      or t.transfer_destination_account_id = f.account_id
      -- Parent de cuotas con al menos un hijo en la cuenta filtrada.
      or exists (select 1 from transactions ch
                  where ch.parent_id = t.id and ch.account_id = f.account_id)
      -- Pago de resumen de un período de la cuenta (tarjeta) filtrada.
      or exists (select 1 from period_payments xp
                   join card_periods xcp on xcp.id = xp.period_id
                  where xp.transaction_id = t.id and xcp.account_id = f.account_id))
 and (f.amount_min is null or abs(t.amount) >= f.amount_min)
 and (f.amount_max is null or abs(t.amount) <= f.amount_max)
left join categories    c  on c.id = t.category_id
left join subcategories s  on s.id = t.subcategory_id
left join accounts      sa on sa.id = t.account_id
left join accounts      da on da.id = t.transfer_destination_account_id
left join institutions  sai on sai.id = sa.institution_id
left join institutions  dai on dai.id = da.institution_id
left join transactions  le on le.id = t.linked_transaction_id
                          and t.type::text = 'reimbursement'
left join categories    lc on lc.id = le.category_id
left join subcategories ls on ls.id = le.subcategory_id
left join lateral (
  select jsonb_agg(jsonb_build_object(
           'id', xp.id,
           'period_id', xp.period_id,
           'period', jsonb_build_object(
             'id', xcp.id, 'start_date', xcp.start_date, 'end_date', xcp.end_date,
             'due_date', xcp.due_date,
             'account', case when xpa.id is null then null else jsonb_build_object(
               'id', xpa.id, 'name', xpa.name, 'type', xpa.type
             ) end
           )
         )) as payments
    from period_payments xp
    join card_periods xcp on xcp.id = xp.period_id
    left join accounts xpa on xpa.id = xcp.account_id
   where xp.transaction_id = t.id
) pp on true
cross join lateral (
  select
    -- Espejo exacto del orden de precedencia de toFinancialMovement.
    case
      when t.is_parent then 'installment_purchase'
      when pp.payments is not null then 'card_payment'
      when t.type::text in ('income', 'expense', 'transfer', 'exchange', 'reimbursement')
        then t.type::text
      else 'adjustment'  -- adjustment + settlement
    end as kind,
    case
      when t.is_parent then coalesce(t.description, c.name, 'Compra en cuotas')
      when pp.payments is not null then 'Pago de resumen'
      when t.type::text = 'reimbursement'
        then coalesce(le.description, t.description, 'Reintegro')
      when t.type::text = 'income' then coalesce(c.name, 'Ingreso')
      when t.type::text = 'expense' then coalesce(c.name, 'Gasto')
      when t.type::text = 'transfer' then 'Transferencia'
      when t.type::text = 'exchange' then 'Cambio'
      when t.type::text = 'settlement'
        then case when t.settlement_direction = 'in' then 'Pago recibido' else 'Saldar deuda' end
      else 'Ajuste'
    end as title,
    -- El reimbursement hereda la descripción del gasto vinculado (la fila se
    -- lee igual que su gasto) — misma regla que el mapper TS.
    case when t.type::text = 'reimbursement'
      then coalesce(le.description, t.description)
      else t.description
    end as eff_description
) calc
where (f.kind_filter is null or calc.kind = f.kind_filter)
  and (f.text_pattern is null
       or concat_ws(' ',
            calc.title,
            calc.eff_description,
            sa.name,
            sai.name,
            da.name,
            dai.name
          ) ilike f.text_pattern)
order by t.date desc, t.created_at desc, t.id desc
limit p_limit + 1 offset p_offset
$$;

--
-- Name: get_owned_account_ids(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_owned_account_ids() RETURNS SETOF uuid
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  select a.id
  from public.accounts a
  where a.type in ('cash', 'bank')
    and a.is_active = true
$$;

--
-- Name: FUNCTION get_owned_account_ids(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_owned_account_ids() IS 'Definición normativa del universo de cuentas propias (type IN (cash,bank) AND is_active). Todo read de saldo la deriva de acá en vez de replicar el predicado.';

--
-- Name: get_purpose_sums(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_purpose_sums(p_today date DEFAULT NULL::date) RETURNS TABLE(purpose_id uuid, purpose_name text, purpose_icon text, currency_code text, reserved numeric)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
with cut as (
  select coalesce(
    p_today,
    (now() at time zone 'America/Argentina/Buenos_Aires')::date
  ) as d
),
allocated as (
  select a.purpose_id, a.currency_code as code, sum(a.amount)::numeric as total
  from public.savings_purpose_allocation a
  where a.date <= (select d from cut)
    and a.currency_code in ('ARS', 'USD')
  group by a.purpose_id, a.currency_code
),
reserves as (
  select r.currency_code as code, sum(r.amount)::numeric as total
  from public.availability_reserve r
  where r.date <= (select d from cut)
    and r.currency_code in ('ARS', 'USD')
  group by r.currency_code
),
codes as (
  select code from reserves
  union
  select code from allocated
)
select
  al.purpose_id                        as purpose_id,
  p.name                               as purpose_name,
  p.icon                               as purpose_icon,
  al.code                              as currency_code,
  coalesce(al.total, 0.00)::numeric    as reserved
from allocated al
join public.savings_purpose p on p.id = al.purpose_id

union all

-- «Sin destino»: el resto, derivado una sola vez.
select
  null::uuid                                                            as purpose_id,
  null::text                                                            as purpose_name,
  null::text                                                            as purpose_icon,
  c.code                                                                as currency_code,
  (coalesce(r.total, 0.00) - coalesce(a.total, 0.00))::numeric          as reserved
from codes c
left join reserves r on r.code = c.code
left join (
  select code, sum(total)::numeric as total from allocated group by code
) a on a.code = c.code
$$;

--
-- Name: FUNCTION get_purpose_sums(p_today date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_purpose_sums(p_today date) IS 'Definición normativa del reparto de lo guardado, por (propósito, moneda), cortado a hoy. purpose_id NULL es «Sin destino» y es EL RESTO —guardado menos lo repartido—, derivado acá y en ningún otro lado. Dos consumidores: el detalle agrupado y el piso del write path.';

--
-- Name: get_reserve_flow_sums(date, date, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reserve_flow_sums(p_from date, p_to date, p_today date DEFAULT NULL::date) RETURNS TABLE(currency_code text, reserved_net numeric)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
with cut as (
  select least(
    p_to,
    coalesce(
      p_today,
      (now() at time zone 'America/Argentina/Buenos_Aires')::date
    )
  ) as d
)
select
  r.currency_code,
  sum(r.amount)::numeric as reserved_net
from public.availability_reserve r
where r.date >= p_from
  and r.date <= (select d from cut)
  and r.currency_code in ('ARS', 'USD')
group by r.currency_code
$$;

--
-- Name: FUNCTION get_reserve_flow_sums(p_from date, p_to date, p_today date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_reserve_flow_sums(p_from date, p_to date, p_today date) IS 'Neto reservado (guardado menos liberado) en un rango, por moneda, acotado al corte temporal. Es el FLUJO del período, nunca el stock acumulado: la fila del dashboard lo consume tal cual.';

--
-- Name: is_household_member(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_household_member(p_household_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.household_member
     where household_id = p_household_id
       and user_id = auth.uid()
  );
$$;

--
-- Name: join_household_by_code(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.join_household_by_code(p_code text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid          uuid := auth.uid();
  v_invite_id    uuid;
  v_household_id uuid;
  v_expires_at   timestamptz;
  v_used_by      uuid;
  v_members      uuid[];
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Caller must not already belong to an active household.
  if exists (
    select 1 from public.household_member m
      join public.household h on h.id = m.household_id
     where m.user_id = v_uid and h.is_active
  ) then
    raise exception 'already_in_household';
  end if;

  -- Scalar SELECT INTO (avoid a rowtype variable, which the parser can mistake
  -- for a relation in field-access expressions).
  select id, household_id, expires_at, used_by
    into v_invite_id, v_household_id, v_expires_at, v_used_by
    from public.household_invite where code = p_code;
  if not found then
    raise exception 'invite_not_found';
  end if;
  if v_used_by is not null then
    raise exception 'invite_used';
  end if;
  if v_expires_at <= now() then
    raise exception 'invite_expired';
  end if;

  -- Household must be active and have capacity.
  if not exists (select 1 from public.household where id = v_household_id and is_active) then
    raise exception 'household_inactive';
  end if;
  if (select count(*) from public.household_member where household_id = v_household_id) >= 2 then
    raise exception 'household_full';
  end if;

  -- Join (the max-two and one-active-household triggers still apply).
  insert into public.household_member (household_id, user_id)
    values (v_household_id, v_uid);

  -- Claim the invite.
  update public.household_invite
     set used_by = v_uid, used_at = now()
   where id = v_invite_id;

  -- Reconfigure the default split to 50·50 between both members.
  select array_agg(user_id) into v_members
    from public.household_member where household_id = v_household_id;
  update public.household
     set default_split = (
       select jsonb_agg(jsonb_build_object('user_id', uid, 'percentage', 50))
         from unnest(v_members) as uid
     )
   where id = v_household_id;

  return v_household_id;
end;
$$;

--
-- Name: pay_card_period_legs(uuid, jsonb, date, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pay_card_period_legs(p_period_id uuid, p_payments jsonb, p_today date, p_charges jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid          uuid := auth.uid();
  v_period       record;
  v_owner        uuid;
  v_card_name    text;
  v_group        uuid := gen_random_uuid();
  v_has_legs     boolean;
  v_stamp_base   numeric(18,2);
  v_charges      jsonb := coalesce(p_charges, '[]'::jsonb);
  v_charge       jsonb;
  v_kind         text;
  v_charge_tx    uuid;
  v_cat          uuid;
  v_subcat       uuid;
  v_payment      jsonb;
  v_alloc        jsonb;
  v_tx           uuid;
  v_tx_currency  text;
  v_tx_amount    numeric(18,2);
  v_tx_fx        numeric(18,6);
  v_account_id   uuid;
  v_date         date;
  v_tx_ids       uuid[] := '{}';
  v_pending_ars  numeric(18,2);
  v_pending_usd  numeric(18,2);
  v_settled      boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Ver 0061: el lock va al principio por los efectos "solo la primera vez".
  select cp.id, cp.account_id, cp.start_date, cp.end_date, cp.due_date
    into v_period
    from public.card_periods cp
   where cp.id = p_period_id
     for update;
  if not found then
    raise exception 'period_not_found';
  end if;

  select a.user_id, a.name into v_owner, v_card_name
    from public.accounts a where a.id = v_period.account_id;
  if v_owner is distinct from v_uid then
    raise exception 'not_owner';
  end if;

  if p_today <= v_period.end_date then
    raise exception 'period_not_closed';
  end if;

  if p_payments is null or jsonb_typeof(p_payments) <> 'array' or jsonb_array_length(p_payments) = 0 then
    raise exception 'no_payments';
  end if;

  -- ── La lista de impuestos: cerrada, sin repetidos, montos positivos ────────
  if jsonb_typeof(v_charges) <> 'array' then
    raise exception 'invalid_charges';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_charges) c
     where coalesce(c ->> 'kind', '') not in (
             'stamp_ars', 'stamp_usd', 'perception_income_tax',
             'vat_digital_services', 'perception_gross_income')
        or (c ->> 'amount') is null
        or (c ->> 'amount')::numeric <= 0
  ) then
    raise exception 'invalid_charge';
  end if;

  if (select count(*) from jsonb_array_elements(v_charges))
     <> (select count(distinct c ->> 'kind') from jsonb_array_elements(v_charges) c) then
    raise exception 'duplicate_charge';
  end if;

  -- Los impuestos sobre dólares solo existen si los dólares se pesifican. Una
  -- allocation que cancela dólares SIN cotización es un pago con dólares, y el banco
  -- no cobra nada de esto. La pantalla ya no los ofrece en ese caso; esto impide que
  -- un cliente desactualizado o con un bug los registre igual.
  if exists (
       select 1 from jsonb_array_elements(v_charges) c where c ->> 'kind' <> 'stamp_ars'
     )
     and exists (
       select 1
         from jsonb_array_elements(p_payments) p,
              jsonb_array_elements(p -> 'allocations') a
        where a ->> 'settles_currency' = 'USD'
          and (a ->> 'fx_rate_to_ars') is null
     ) then
    raise exception 'usd_charges_with_usd_payment';
  end if;

  select exists (
    select 1 from public.period_payments pp where pp.period_id = p_period_id
  ) into v_has_legs;

  -- ── Los impuestos van PRIMERO, y solo en el primer pago ────────────────────
  -- Son cargos del resumen: suben la deuda en pesos. Ver 0061 sobre por qué antes de
  -- las patas. Se conserva el código de error del sello para no romper el mapeo de
  -- la app: la regla es la misma, ahora para todos los impuestos.
  if jsonb_array_length(v_charges) > 0 then
    if v_has_legs then
      raise exception 'stamp_tax_only_on_first_payment';
    end if;

    select id into v_cat from public.categories
     where canonical_name = 'impuestos' and user_id is null limit 1;

    -- Dos pasadas: percepciones (fase 1) y sellos (fase 2), con la base congelada
    -- entre medio.
    for v_charge in
      select c.value
        from jsonb_array_elements(v_charges) c
       order by case when c.value ->> 'kind' in ('stamp_ars', 'stamp_usd') then 2 else 1 end
    loop
      v_kind := v_charge ->> 'kind';

      if v_kind in ('stamp_ars', 'stamp_usd') and v_stamp_base is null then
        select p.pending into v_stamp_base
          from public.card_period_pending(p_period_id) p
         where p.currency_code = 'ARS';
        v_stamp_base := coalesce(v_stamp_base, 0);
      end if;

      select id into v_subcat from public.subcategories
       where user_id is null
         and category_id = v_cat
         and canonical_name = case v_kind
               when 'stamp_ars'               then 'impuesto-de-sellos'
               when 'stamp_usd'               then 'impuesto-de-sellos'
               when 'perception_income_tax'   then 'percepcion-ganancias'
               when 'vat_digital_services'    then 'iva-servicios-digitales'
               when 'perception_gross_income' then 'percepcion-iibb'
             end
       limit 1;

      insert into public.transactions (
        user_id, account_id, type, amount, currency_code, date,
        category_id, subcategory_id, description, is_parent, status,
        card_period_id, due_date, fx_rate_to_ars
      ) values (
        v_uid, v_period.account_id, 'expense', (v_charge ->> 'amount')::numeric(18,2), 'ARS',
        v_period.end_date,
        v_cat, v_subcat,
        case v_kind
          when 'stamp_ars'               then 'Impuesto de sellos'
          when 'stamp_usd'               then 'Impuesto de sellos (dólares)'
          when 'perception_income_tax'   then 'Percepción RG 5617'
          when 'vat_digital_services'    then 'IVA servicios digitales'
          when 'perception_gross_income' then 'Percepción Ingresos Brutos'
        end,
        false, 'pending',
        p_period_id, v_period.due_date, null
      )
      returning id into v_charge_tx;

      insert into public.period_payment_charges (period_id, payment_group_id, transaction_id, kind)
      values (p_period_id, v_group, v_charge_tx, v_kind);
    end loop;
  end if;

  -- ── Los pagos: una transacción por débito, sus allocations como patas ──────
  for v_payment in select value from jsonb_array_elements(p_payments)
  loop
    v_account_id := (v_payment ->> 'payment_account_id')::uuid;
    v_date       := (v_payment ->> 'payment_date')::date;

    if not exists (
      select 1 from public.accounts a
       where a.id = v_account_id and a.user_id = v_uid and a.type::text <> 'credit'
    ) then
      raise exception 'payment_account_invalid';
    end if;

    select
      case when bool_or((a ->> 'fx_rate_to_ars') is not null) then 'ARS'
           else min(a ->> 'settles_currency') end,
      max((a ->> 'fx_rate_to_ars')::numeric(18,6)),
      sum(
        case when (a ->> 'fx_rate_to_ars') is not null
             then round((a ->> 'settles_amount')::numeric * (a ->> 'fx_rate_to_ars')::numeric, 2)
             else (a ->> 'settles_amount')::numeric
        end
      )
      into v_tx_currency, v_tx_fx, v_tx_amount
      from jsonb_array_elements(v_payment -> 'allocations') a;

    if v_tx_amount is null or v_tx_amount <= 0 then
      raise exception 'payment_without_allocations';
    end if;

    if not exists (
      select 1 from public.account_currencies ac
       where ac.account_id = v_account_id and ac.currency_code = v_tx_currency and ac.is_active
    ) then
      raise exception 'payment_account_currency_inactive';
    end if;

    insert into public.transactions (
      user_id, account_id, type, amount, currency_code, date,
      category_id, description, is_parent, status, card_period_id, fx_rate_to_ars
    ) values (
      v_uid, v_account_id, 'expense', v_tx_amount, v_tx_currency, v_date,
      null, 'Pago de tarjeta ' || v_card_name, false, null, null, v_tx_fx
    )
    returning id into v_tx;

    v_tx_ids := v_tx_ids || v_tx;

    -- Los impuestos se vinculan en `period_payment_charges`, no acá:
    -- `stamp_tax_transaction_id` queda solo para revertir pagos anteriores.
    for v_alloc in select value from jsonb_array_elements(v_payment -> 'allocations')
    loop
      insert into public.period_payments (
        period_id, transaction_id, payment_group_id,
        settles_currency, settles_amount, fx_rate_to_ars
      ) values (
        p_period_id, v_tx, v_group,
        v_alloc ->> 'settles_currency',
        (v_alloc ->> 'settles_amount')::numeric(18,2),
        (v_alloc ->> 'fx_rate_to_ars')::numeric(18,6)
      );
    end loop;
  end loop;

  -- ── El barrido, solo si el resumen quedó saldado ───────────────────────────
  select
    max(case when p.currency_code = 'ARS' then p.pending end),
    max(case when p.currency_code = 'USD' then p.pending end)
    into v_pending_ars, v_pending_usd
    from public.card_period_pending(p_period_id) p;

  v_settled := coalesce(v_pending_ars, 0) = 0 and coalesce(v_pending_usd, 0) = 0;

  -- Ver 0061: la operación salda el resumen, o no ocurre.
  if not v_settled then
    raise exception
      'statement_not_settled: the operation leaves % ARS and % USD pending',
      coalesce(v_pending_ars, 0), coalesce(v_pending_usd, 0)
      using errcode = 'GRN04',
            detail = coalesce(v_pending_ars, 0)::text || '|' || coalesce(v_pending_usd, 0)::text;
  end if;

  update public.transactions
     set status = 'paid'
   where card_period_id = p_period_id
     and status = 'pending';

  return jsonb_build_object(
    'payment_group_id',  v_group,
    'transaction_ids',   to_jsonb(v_tx_ids),
    'settled',           v_settled,
    'pending_ars',       coalesce(v_pending_ars, 0),
    'pending_usd',       coalesce(v_pending_usd, 0),
    -- La base del sello en pesos, para que la app aprenda la alícuota. NULL si no se
    -- registró ningún sello.
    'stamp_tax_base_ars', v_stamp_base
  );
end;
$$;

--
-- Name: pay_card_period_legs(uuid, jsonb, date, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pay_card_period_legs(p_period_id uuid, p_payments jsonb, p_today date, p_stamp_tax_amount numeric DEFAULT 0) RETURNS jsonb
    LANGUAGE sql
    SET search_path TO 'public'
    AS $$
  select public.pay_card_period_legs(
    p_period_id,
    p_payments,
    p_today,
    case when coalesce(p_stamp_tax_amount, 0) > 0
         then jsonb_build_array(jsonb_build_object('kind', 'stamp_ars', 'amount', p_stamp_tax_amount))
         else '[]'::jsonb
    end
  );
$$;

--
-- Name: promote_classification_to_household(uuid, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.promote_classification_to_household(p_household_id uuid, p_category_id uuid, p_subcategory_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if p_household_id is null then
    return;
  end if;

  if p_category_id is not null then
    update public.categories c
       set household_id = p_household_id
     where c.id = p_category_id
       and c.user_id is not null
       and c.household_id is null
       and exists (
         select 1 from public.household_member hm
          where hm.household_id = p_household_id and hm.user_id = c.user_id
       );
  end if;

  if p_subcategory_id is not null then
    update public.subcategories s
       set household_id = p_household_id
     where s.id = p_subcategory_id
       and s.user_id is not null
       and s.household_id is null
       and exists (
         select 1 from public.household_member hm
          where hm.household_id = p_household_id and hm.user_id = s.user_id
       );
  end if;
end;
$$;

--
-- Name: recurrence_admits_occurrence(uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_admits_occurrence(p_id uuid, p_date date) RETURNS text
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_rule         public.recurrences;
  v_is_occ       boolean;
  v_spent_before int;
begin
  select * into v_rule from public.recurrences where id = p_id;
  if not found then
    return 'not_an_occurrence';
  end if;

  if exists (
    select 1 from public.recurrence_instances i
     where i.recurrence_id = p_id and i.due_date = p_date and i.status <> 'pending'
  ) then
    return 'already_resolved';
  end if;

  select a.is_occurrence into v_is_occ
    from public.recurrence_calendar_around(p_id, p_date, 0, 0) a;
  if not coalesce(v_is_occ, false) then
    return 'not_an_occurrence';
  end if;

  if v_rule.max_occurrences is not null then
    select public.recurrence_positions_spent(p_id, p_date - 1)
         - (select count(distinct i.due_date)::int
              from public.recurrence_instances i
             where i.recurrence_id = p_id
               and i.status in ('confirmed', 'skipped')
               and i.due_date is not null
               and i.due_date > p_date - 1
               and (v_rule.seed_occurrence_date is null or i.due_date <> v_rule.seed_occurrence_date))
      into v_spent_before;
    if coalesce(v_spent_before, 0) >= v_rule.max_occurrences then
      return 'beyond_limit';
    end if;
  end if;

  return null;
end $$;

--
-- Name: recurrence_calendar_around(uuid, date, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_calendar_around(p_id uuid, p_date date, p_before integer DEFAULT 1, p_after integer DEFAULT 1) RETURNS TABLE(is_occurrence boolean, lo date, hi date)
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_rule   public.recurrences;
  v_cover  public.recurrence_schedule_versions;
  v_step   interval;
  v_reach  date;
  v_before int := greatest(p_before, 1);
  v_after  int := greatest(p_after, 1);
begin
  select * into v_rule from public.recurrences where id = p_id;
  if not found then
    return;
  end if;

  -- La versión vigente en `p_date`; si ninguna empezó todavía, la primera.
  select * into v_cover
    from public.recurrence_schedule_versions v
   where v.recurrence_id = p_id and v.effective_from <= p_date
   order by v.effective_from desc
   limit 1;
  if not found then
    select * into v_cover
      from public.recurrence_schedule_versions v
     where v.recurrence_id = p_id
     order by v.effective_from
     limit 1;
  end if;
  if not found then
    return query select false, p_date, p_date;
    return;
  end if;

  v_step  := public.recurrence_step_interval(v_cover.interval_unit, v_cover.interval_count);
  -- Hasta dónde hace falta enumerar para tener `p_after` vecinos por delante.
  v_reach := (p_date + v_step * (v_after + 1))::date;

  return query
  with positions as (
    select (v.anchor_date + (public.recurrence_step_interval(v.interval_unit, v.interval_count) * n))::date as d,
           v.effective_from,
           v.effective_until
      from public.recurrence_schedule_versions v
      cross join lateral generate_series(
        0,
        -- Mismo acotamiento que recurrence_positions_spent: días hasta el
        -- alcance, divididos por el largo mínimo del paso, más margen.
        (case v.interval_unit
           when 'day'   then greatest(0, v_reach - v.anchor_date) / v.interval_count
           when 'week'  then greatest(0, v_reach - v.anchor_date) / (v.interval_count * 7)
           when 'month' then greatest(0, v_reach - v.anchor_date) / (v.interval_count * 28)
           when 'year'  then greatest(0, v_reach - v.anchor_date) / (v.interval_count * 365)
         end) + 2
      ) n
     where v.recurrence_id = p_id
  ), real as (
    select distinct p.d
      from positions p
     where p.d >= p.effective_from
       and (p.effective_until is null or p.d <= p.effective_until)
       and (v_rule.end_date is null or p.d <= v_rule.end_date)
       and (v_rule.seed_occurrence_date is null or p.d <> v_rule.seed_occurrence_date)
       and not exists (
         select 1 from public.recurrence_pauses ps
          where ps.recurrence_id = p_id
            and p.d > ps.paused_from
            and (ps.resumed_at is null or p.d < ps.resumed_at)
       )
  )
  select
    exists (select 1 from real r where r.d = p_date),
    coalesce(
      (select r.d from real r where r.d < p_date order by r.d desc offset v_before - 1 limit 1),
      -- Sin vencimiento anterior (es el PRIMERO de la regla): un paso hacia atrás
      -- por cada vecino pedido, igual que hacia adelante cuando no hay siguiente.
      -- No `start_date`: en una regla nueva coincide con el primer vencimiento, y
      -- la ventana no llegaría al pago del 3 de algo que vence el 23 — el caso
      -- que motiva todo esto.
      (p_date - v_step * v_before)::date
    ),
    coalesce(
      (select r.d from real r where r.d > p_date order by r.d asc offset v_after - 1 limit 1),
      -- Sin vencimiento siguiente (último de un plan con tope): un paso más.
      (p_date + v_step * v_after)::date
    );
end $$;

--
-- Name: recurrence_candidate_effective_dates(date, integer, text, date, date, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_candidate_effective_dates(p_anchor date, p_interval_count integer, p_interval_unit text, p_from date, p_end_date date DEFAULT NULL::date, p_remaining integer DEFAULT NULL::integer) RETURNS TABLE(effective_from date)
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_step interval := case p_interval_unit
                       when 'day'   then make_interval(days   => p_interval_count)
                       when 'week'  then make_interval(weeks  => p_interval_count)
                       when 'month' then make_interval(months => p_interval_count)
                       when 'year'  then make_interval(years  => p_interval_count)
                     end;
  v_skip int;
begin
  if v_step is null or p_interval_count < 1 then
    raise exception 'unknown schedule: % every %', p_interval_unit, p_interval_count
      using errcode = 'check_violation';
  end if;

  -- Jump most of the way arithmetically instead of walking from the anchor: a
  -- rule every 3 days anchored years back would be tens of thousands of steps.
  v_skip := greatest(
    0,
    case p_interval_unit
      when 'day'   then (p_from - p_anchor) / (p_interval_count * 1)
      when 'week'  then (p_from - p_anchor) / (p_interval_count * 7)
      when 'month' then ((extract(year from age(p_from, p_anchor))::int * 12
                          + extract(month from age(p_from, p_anchor))::int) / p_interval_count)
      when 'year'  then (extract(year from age(p_from, p_anchor))::int / p_interval_count)
    end - 1
  );

  -- A rule that has already spent its cap has no next occurrence at all, and a
  -- date past `end_date` is not one either. Offering them would put a promise in
  -- front of the user that the calendar refuses to keep.
  if p_remaining is not null and p_remaining <= 0 then
    return;
  end if;

  return query
    select d
      from generate_series(v_skip, v_skip + 40) as n,
           lateral (select (p_anchor + (v_step * n))::date as d) x
     where d >= p_from
       and (p_end_date is null or d <= p_end_date)
     order by d
     limit least(2, coalesce(p_remaining, 2));
end $$;

--
-- Name: recurrence_instance_compat(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_instance_compat() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  -- An old client inserting a new occurrence: it wrote `scheduled_date` and not
  -- `due_date`. There the datum IS exact (the generator produced it), so it is
  -- derived. Only on INSERT: on an UPDATE the row already has its `due_date`,
  -- and an old confirmation overwrites `scheduled_date` with the payment date —
  -- deriving it there would fabricate the wrong identity.
  --
  -- That is why `scheduled_date` is NOT an alias of `due_date`: it is mirrored
  -- once on insert, and from that moment an old client can make them diverge.
  -- It is a legacy compatibility column, and new code must not read it either
  -- as a due date or as a payment date.
  if TG_OP = 'INSERT' and NEW.due_date is null then
    NEW.due_date := NEW.scheduled_date;
    NEW.due_date_is_unknown := false;
  end if;

  -- An old client confirming: until migration C, confirming always created the
  -- movement. Linking does not exist in those versions.
  if NEW.status = 'confirmed' and NEW.resolution_kind is null then
    NEW.resolution_kind := 'created';
  end if;

  -- ── Identity immutability ────────────────────────────────────────────────
  --
  -- The coherence CHECK validates the row's FINAL STATE, not the TRANSITION, so
  -- on its own it lets through two writes that break the contract:
  --
  --   update … set due_date = '2026-09-11' where due_date = '2026-09-10';
  --   update … set due_date = null, due_date_is_unknown = true;
  --
  -- The first moves an already established identity; the second erases it, and
  -- with it the protection of the partial index — the same occurrence could
  -- materialize again. The only allowed transitions are these:
  --
  --   exact    → the same, unchanged.
  --   unknown  → still unknown.
  --   unknown  → exact, once (the user fixes the history).
  --   exact    → another date, or unknown  ⇒  REJECTED.
  if TG_OP = 'UPDATE' and OLD.due_date is not null
     and (NEW.due_date is distinct from OLD.due_date) then
    raise exception
      'due_date is immutable: occurrence % already holds identity %, and the write tried to %.',
      OLD.id, OLD.due_date,
      case when NEW.due_date is null then 'clear it'
           else 'move it to ' || NEW.due_date end
      using errcode = '23514';
  end if;

  -- The flag is derived, never declared: that way a history fix filling in
  -- `due_date` does not fail for forgetting to lower the flag.
  NEW.due_date_is_unknown := (NEW.due_date is null);

  return NEW;
end $$;

--
-- Name: recurrence_link_candidates(uuid, date, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_link_candidates(p_recurrence_id uuid, p_due_date date, p_widen boolean DEFAULT false) RETURNS TABLE(id uuid, date date, amount numeric, currency_code text, account_id uuid, description text, category_id uuid, is_shared boolean, needs_conversion boolean)
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  with rule as (
    select * from public.recurrences
     where id = p_recurrence_id and user_id = public.current_user_id()
  ), win as (
    -- Del vencimiento ANTERIOR al SIGUIENTE, tomados del calendario real.
    -- Ampliar lleva tres vecinos para cada lado.
    select a.lo, a.hi, r.*
      from rule r
      cross join lateral public.recurrence_calendar_around(
        r.id, p_due_date,
        case when p_widen then 3 else 1 end,
        case when p_widen then 3 else 1 end
      ) a
  )
  select t.id, t.date, t.amount, t.currency_code, t.account_id, t.description,
         t.category_id, t.is_shared,
         (w.household_id is not null and not t.is_shared) as needs_conversion
    from public.transactions t
   cross join win w
   where t.user_id = public.current_user_id()
     -- Mismo tipo funcional y misma moneda: vincular un ingreso a una regla de
     -- gasto haría que el historial afirme algo falso.
     --
     -- El cast NO es cosmético: `transactions.type` es el enum `transaction_type`
     -- y `recurrences.movement_type` es TEXT con un CHECK, y Postgres no tiene un
     -- operador entre los dos. Se lleva el enum a texto y no al revés porque
     -- `text::transaction_type` revienta con cualquier valor que no sea una
     -- etiqueta, mientras que el enum siempre tiene representación textual.
     and t.type::text = w.movement_type
     and t.currency_code = w.currency_code
     -- Lo que NUNCA resuelve un vencimiento: una sola definición, la misma que
     -- valida vincular (0076).
     and public.recurrence_movement_linkable(t)
     and t.date >= w.lo::date
     and t.date <= w.hi::date
     -- NO VINCULADO A NINGUNA OCURRENCIA, de ninguna regla.
     and not exists (
       select 1 from public.recurrence_instances i
        where i.confirmed_transaction_id = t.id
     )
     -- Un movimiento ya compartido con otro hogar u otro reparto NO se ofrece
     -- (decisión 13 de fix-recurrence-backlog): pisarlo destruiría una deuda que
     -- el otro miembro ya ve, y deshacerlo exigiría restaurar un estado
     -- compartido arbitrario. Excluirlo cuesta un candidato menos en una lista.
     and (
       w.household_id is null
       or not t.is_shared
       or (
         t.household_id = w.household_id
         and public.recurrence_split_matches(t.id, w.default_split)
       )
     )
   order by
     -- Primero lo que coincide por NOMBRE con la regla, después el importe más
     -- parecido, después la fecha más cercana al vencimiento (0077). La cuenta
     -- no ordena: lo que el usuario reconoce es qué fue, no desde dónde lo pagó.
     --
     -- Coincidir por nombre sigue la misma cadena con que la app nombra la
     -- regla: su descripción si la tiene, y si no, su subcategoría, y si no, su
     -- categoría.
     case
       when nullif(btrim(w.description), '') is not null then
         translate(lower(btrim(coalesce(t.description, ''))), 'áéíóúüñ', 'aeiouun')
           is distinct from translate(lower(btrim(w.description)), 'áéíóúüñ', 'aeiouun')
       when w.subcategory_id is not null then
         t.subcategory_id is distinct from w.subcategory_id
       when w.category_id is not null then
         t.category_id is distinct from w.category_id
       else true
     end,
     abs(t.amount - w.amount),
     abs(t.date - p_due_date),
     t.id;
$$;

--
-- Name: recurrence_link_movement(uuid, date, uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_link_movement(p_recurrence_id uuid, p_due_date date, p_transaction_id uuid, p_confirm_conversion boolean DEFAULT false) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_uid        uuid := public.current_user_id();
  v_rule       public.recurrences;
  v_tx         public.transactions;
  v_converted  boolean := false;
  v_instance   uuid;
  v_split      jsonb;
  v_reason     text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'GRN10';
  end if;

  select * into v_rule from public.recurrences
   where id = p_recurrence_id and user_id = v_uid for update;
  if not found then
    raise exception 'rule_not_found' using errcode = 'GRN10';
  end if;
  if v_rule.status = 'deleted' then
    raise exception 'rule_deleted' using errcode = 'GRN10';
  end if;

  select * into v_tx from public.transactions
   where id = p_transaction_id and user_id = v_uid for update;
  if not found then
    raise exception 'movement_not_found' using errcode = 'GRN10';
  end if;

  -- Mismo cast que en los candidatos, y por la misma razón: acá el cuerpo es
  -- PL/pgSQL, así que esta línea no se valida al crear la función — habría
  -- fallado recién al vincular, con el movimiento ya elegido por el usuario.
  if v_tx.type::text <> v_rule.movement_type or v_tx.currency_code <> v_rule.currency_code then
    raise exception 'movement_incompatible' using errcode = 'GRN11';
  end if;

  -- Lo que la lista no ofrece, vincular tampoco lo acepta (0076). Sin esto la
  -- lista sería la única defensa, y cualquier otro camino podría vincular una
  -- cuota o el débito de un pago de resumen.
  if not public.recurrence_movement_linkable(v_tx) then
    raise exception 'movement_not_linkable' using errcode = 'GRN19';
  end if;

  -- Un movimiento resuelve UN vencimiento. Sin esto, el mismo gasto podría saldar
  -- dos meses y la regla parecería al día con la mitad de los pagos.
  if exists (select 1 from public.recurrence_instances i
              where i.confirmed_transaction_id = p_transaction_id) then
    raise exception 'movement_already_linked' using errcode = 'GRN12';
  end if;

  -- ── Compartido: las tres ramas de la decisión 13 ─────────────────────────
  if v_rule.household_id is not null then
    if v_tx.is_shared then
      if v_tx.household_id is distinct from v_rule.household_id
         or not public.recurrence_split_matches(v_tx.id, v_rule.default_split) then
        raise exception 'movement_shared_elsewhere' using errcode = 'GRN13';
      end if;
      -- Reparto compatible: se vincula sin tocar nada.
    else
      -- Personal: se convierte, pero SÓLO con confirmación explícita. Esto mueve
      -- la deuda del hogar, y nadie puede descubrirlo después de que pasó.
      if not p_confirm_conversion then
        raise exception 'conversion_not_confirmed' using errcode = 'GRN14';
      end if;

      update public.transactions
         set is_shared = true, household_id = v_rule.household_id
       where id = v_tx.id;

      for v_split in
        select value from jsonb_array_elements(v_rule.default_split)
      loop
        insert into public.shared_expense_split
          (transaction_id, household_id, user_id, percentage, amount_assigned)
        values (
          v_tx.id, v_rule.household_id, (v_split ->> 'user_id')::uuid,
          (v_split ->> 'percentage')::numeric,
          round(v_tx.amount * (v_split ->> 'percentage')::numeric / 100, 2)
        )
        on conflict (transaction_id, user_id) do update
          set percentage = excluded.percentage,
              amount_assigned = excluded.amount_assigned;
      end loop;

      -- El resto por diferencia, a la primera parte: la suma de los splits tiene
      -- que dar el total exacto o el invariante diferido rechaza el commit.
      update public.shared_expense_split s
         set amount_assigned = s.amount_assigned + (
               v_tx.amount - (select sum(x.amount_assigned)
                                from public.shared_expense_split x
                               where x.transaction_id = v_tx.id)
             )
       where s.transaction_id = v_tx.id
         and s.user_id = (select (value ->> 'user_id')::uuid
                            from jsonb_array_elements(v_rule.default_split)
                           limit 1);

      v_converted := true;
    end if;
  end if;

  -- ── La ocurrencia ────────────────────────────────────────────────────────
  --
  -- `resolution_kind = 'linked'` se escribe EXPLÍCITAMENTE: el trigger de
  -- compatibilidad de 0064 pone 'created' a toda confirmación que no lo declare,
  -- y esa distinción es la que decide qué hace deshacer.
  -- LA FOTO ES DEL MOVIMIENTO, no de lo que la regla preveía. Los dos caminos
  -- terminan en la misma fila y tenían que dejarla igual: la rama de abajo, que
  -- crea la ocurrencia, ya copiaba importe, cuenta, clasificación y descripción
  -- del movimiento; ésta, que aprovecha una ocurrencia que el calendario ya
  -- había materializado, sólo marcaba el vínculo y dejaba la foto sembrada por
  -- el generador. El historial de la regla mostraba entonces el importe de la
  -- regla sobre un vencimiento resuelto con un movimiento de otro importe, y
  -- desvincular no lo revelaba: el número era plausible.
  --
  -- `transfer_destination_account_id`, `household_id` y `split` NO se tocan: son
  -- de la REGLA, no del movimiento, y la rama de abajo también los toma de ahí.
  update public.recurrence_instances
     set status = 'confirmed',
         confirmed_transaction_id = p_transaction_id,
         resolution_kind = 'linked',
         linked_conversion = v_converted,
         resolved_at = now(),
         amount = v_tx.amount,
         account_id = v_tx.account_id,
         currency_code = v_tx.currency_code,
         category_id = v_tx.category_id,
         subcategory_id = v_tx.subcategory_id,
         description = v_tx.description
   where recurrence_id = p_recurrence_id
     and due_date = p_due_date
     and user_id = v_uid
     and status = 'pending'
   returning id into v_instance;

  if v_instance is null then
    -- VALIDAR EL VENCIMIENTO ANTES DE CREARLE UNA IDENTIDAD. Un `p_due_date` que
    -- el calendario no produce dejaría una ocurrencia fantasma, y con el conteo
    -- nuevo esa ocurrencia resuelta gastaría una posición del límite.
    v_reason := public.recurrence_admits_occurrence(p_recurrence_id, p_due_date);
    if v_reason is not null then
      raise exception '%', v_reason
        using errcode = case v_reason
                          when 'beyond_limit'     then 'GRN17'
                          when 'already_resolved' then 'GRN18'
                          else                         'GRN16'
                        end;
    end if;

    insert into public.recurrence_instances
      (recurrence_id, user_id, due_date, scheduled_date, status,
       confirmed_transaction_id, resolution_kind, linked_conversion, resolved_at,
       amount, account_id, transfer_destination_account_id, currency_code,
       category_id, subcategory_id, description, household_id, split)
    values
      (p_recurrence_id, v_uid, p_due_date, p_due_date, 'confirmed',
       p_transaction_id, 'linked', v_converted, now(),
       v_tx.amount, v_tx.account_id, v_rule.transfer_destination_account_id,
       v_tx.currency_code, v_tx.category_id, v_tx.subcategory_id, v_tx.description,
       v_rule.household_id, v_rule.default_split)
    returning id into v_instance;
  end if;

  return v_instance;
end $$;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    account_id uuid,
    category_id uuid,
    subcategory_id uuid,
    type public.transaction_type NOT NULL,
    amount numeric(18,2) NOT NULL,
    currency_code text NOT NULL,
    date date NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    transfer_destination_account_id uuid,
    is_parent boolean DEFAULT false NOT NULL,
    status text,
    due_date date,
    parent_id uuid,
    installment_n smallint,
    installments_total smallint,
    card_period_id uuid,
    fx_rate_to_ars numeric(18,6),
    destination_amount numeric(18,2),
    destination_currency text,
    linked_transaction_id uuid,
    reimbursement_target text,
    estimated_amount numeric(18,2),
    received_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    is_shared boolean DEFAULT false NOT NULL,
    household_id uuid,
    settlement_direction text,
    CONSTRAINT chk_account_id_required_for_child CHECK (((is_parent = true) OR (account_id IS NOT NULL))),
    CONSTRAINT chk_adjustment_amount_nonzero CHECK ((((type)::text <> 'adjustment'::text) OR (amount <> (0)::numeric))),
    CONSTRAINT chk_amount_positive_non_adjustment CHECK ((((type)::text = 'adjustment'::text) OR (amount > (0)::numeric))),
    CONSTRAINT chk_destination_fields_only_exchange CHECK ((((type)::text = 'exchange'::text) OR ((destination_amount IS NULL) AND (destination_currency IS NULL)))),
    CONSTRAINT chk_exchange_currencies_differ CHECK ((((type)::text <> 'exchange'::text) OR (currency_code <> destination_currency))),
    CONSTRAINT chk_exchange_destination_positive CHECK ((((type)::text <> 'exchange'::text) OR (destination_amount > (0)::numeric))),
    CONSTRAINT chk_exchange_has_destination CHECK ((((type)::text <> 'exchange'::text) OR ((transfer_destination_account_id IS NOT NULL) AND (destination_amount IS NOT NULL) AND (destination_currency IS NOT NULL)))),
    CONSTRAINT chk_installment_fields_consistent CHECK ((((installment_n IS NULL) AND (installments_total IS NULL)) OR ((installment_n IS NOT NULL) AND (installments_total IS NOT NULL) AND (installment_n >= 1) AND (installment_n <= installments_total)) OR ((is_parent = true) AND (installment_n IS NULL) AND (installments_total IS NOT NULL) AND (installments_total >= 1)))),
    CONSTRAINT chk_installments_ars_only CHECK (((installments_total IS NULL) OR (installments_total <= 1) OR (currency_code = 'ARS'::text))),
    CONSTRAINT chk_is_shared_has_household CHECK ((((is_shared = true) AND (household_id IS NOT NULL)) OR ((is_shared = false) AND (household_id IS NULL)))),
    CONSTRAINT chk_non_transfer_no_destination CHECK ((((type)::text = ANY (ARRAY['transfer'::text, 'exchange'::text])) OR (transfer_destination_account_id IS NULL))),
    CONSTRAINT chk_parent_row_is_off_ledger CHECK (((is_parent = false) OR ((account_id IS NULL) AND (card_period_id IS NULL) AND (status IS NULL)))),
    CONSTRAINT chk_reimbursement_fields CHECK ((((type = 'reimbursement'::public.transaction_type) AND (linked_transaction_id IS NOT NULL) AND (reimbursement_target IS NOT NULL) AND (estimated_amount IS NOT NULL)) OR ((type <> 'reimbursement'::public.transaction_type) AND (linked_transaction_id IS NULL) AND (reimbursement_target IS NULL) AND (estimated_amount IS NULL) AND (received_at IS NULL) AND (cancelled_at IS NULL)))),
    CONSTRAINT chk_reimbursement_state CHECK (((received_at IS NULL) OR (cancelled_at IS NULL))),
    CONSTRAINT chk_reimbursement_target_valid CHECK (((reimbursement_target IS NULL) OR (reimbursement_target = ANY (ARRAY['account'::text, 'statement'::text])))),
    CONSTRAINT chk_settlement_direction_presence CHECK (((((type)::text = 'settlement'::text) AND (settlement_direction IS NOT NULL)) OR (((type)::text <> 'settlement'::text) AND (settlement_direction IS NULL)))),
    CONSTRAINT chk_settlement_direction_valid CHECK (((settlement_direction IS NULL) OR (settlement_direction = ANY (ARRAY['out'::text, 'in'::text])))),
    CONSTRAINT chk_transaction_status_valid CHECK (((status IS NULL) OR (status = ANY (ARRAY['pending'::text, 'paid'::text])))),
    CONSTRAINT chk_transfer_different_accounts CHECK ((((type)::text <> 'transfer'::text) OR (account_id <> transfer_destination_account_id))),
    CONSTRAINT chk_transfer_has_destination CHECK ((((type)::text <> 'transfer'::text) OR (transfer_destination_account_id IS NOT NULL)))
);

--
-- Name: recurrence_movement_linkable(public.transactions); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_movement_linkable(t public.transactions) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  select
    -- La madre de cuotas no es un movimiento que alguien haya pagado, y una
    -- cuota cuelga de su compra: no se borra ni se edita sola.
    coalesce(t.is_parent, false) = false
    and t.parent_id is null
    -- Los tipos que no son movimientos del usuario en este sentido.
    and t.type not in ('settlement', 'reimbursement')
    -- El débito de un pago de resumen y su impuesto de sellos: los escribe y los
    -- borra Tarjetas, no el usuario.
    and not exists (
      select 1 from public.period_payments pp
       where pp.transaction_id = t.id
          or pp.stamp_tax_transaction_id = t.id
    )
    -- El sello de un pago anterior al vínculo (0050): en el resumen, con la
    -- subcategoría del sistema, en un resumen cuyo pago no registró su sello.
    and not (
      t.card_period_id is not null
      and exists (
        select 1 from public.subcategories s
         where s.id = t.subcategory_id
           and s.user_id is null
           and s.canonical_name = 'impuesto-de-sellos'
      )
      and exists (
        select 1 from public.period_payments pp
         where pp.period_id = t.card_period_id
           and not pp.stamp_tax_link_known
      )
    );
$$;

--
-- Name: recurrence_positions_before(uuid, date, date, integer, text, date, integer, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_positions_before(p_id uuid, p_floor date, p_anchor date, p_interval_count integer, p_interval_unit text, p_seed date, p_max integer, p_end_date date) RETURNS integer
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_spent int;
  v_step  interval;
  v_span  int;
  v_on    boolean;
  v_k     int;
begin
  -- Up to the day the outgoing schedule stops: the day before the new one rules,
  -- or today when the new one is still ahead — the gap between produces nothing.
  v_spent := public.recurrence_positions_spent(p_id, least(v_today, p_floor - 1));

  -- Before the floor, so the current calendar cannot reach it: it is offset.
  if p_seed is null or p_seed < p_floor or p_seed < p_anchor then
    return v_spent;
  end if;

  v_step := case p_interval_unit
              when 'day'   then make_interval(days   => p_interval_count)
              when 'week'  then make_interval(weeks  => p_interval_count)
              when 'month' then make_interval(months => p_interval_count)
              when 'year'  then make_interval(years  => p_interval_count)
            end;
  if v_step is null or p_interval_count < 1 then
    raise exception 'unknown schedule: % every %', p_interval_unit, p_interval_count
      using errcode = 'check_violation';
  end if;

  v_span := greatest(0, (p_seed - p_anchor)) + 1;
  v_span := case p_interval_unit
              when 'day'   then v_span / p_interval_count
              when 'week'  then v_span / (p_interval_count * 7)
              when 'month' then v_span / (p_interval_count * 28)
              when 'year'  then v_span / (p_interval_count * 365)
            end + 2;

  -- WHERE the seed sits among the positions this schedule still has to walk, and
  -- whether it is one of them at all.
  select bool_or(d = p_seed), count(*) filter (where d < p_seed)
    into v_on, v_k
    from generate_series(0, v_span) n
    cross join lateral (select (p_anchor + (v_step * n))::date as d) x
   where d >= p_floor and d <= p_seed;

  -- Not a position of this calendar: nobody walks it, so it stays.
  if not coalesce(v_on, false) then
    return v_spent;
  end if;

  -- BEING ON THE CALENDAR IS NOT BEING REACHED BY IT. A progression contains
  -- every one of its dates; a rule walks only as far as its end and its cap let
  -- it. A seed past either is spent once and never counted again, so taking it
  -- out of the offset would spend it zero times.
  if p_end_date is not null and p_seed > p_end_date then
    return v_spent;
  end if;
  -- `v_spent` already counts the seed, so what is left to walk from the floor is
  -- `p_max - (v_spent - 1)` positions, at indices 0 .. p_max - v_spent.
  if p_max is not null and v_k > p_max - v_spent then
    return v_spent;
  end if;

  return v_spent - 1;
end $$;

--
-- Name: recurrence_positions_spent(uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_positions_spent(p_id uuid, p_today date) RETURNS integer
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_rule     public.recurrences;
  v_version  record;
  v_next     date;
  v_to       date;
  v_step     interval;
  v_produced int := 0;
  v_count    int;
  v_span     int;
  v_seed     date;
  v_upfront  boolean := false;
  v_prefix   boolean;
  v_ahead    int;
begin
  select * into v_rule from public.recurrences where id = p_id;
  if not found then
    return 0;
  end if;

  -- THE SEED IS A SPENT POSITION, always. The movement is in the ledger from the
  -- day the rule is created, dated ahead or not, and no version of the schedule
  -- need produce it for that to be true. Correcting a reference date is exactly
  -- the case where none does — the seed's own date falls in the gap the
  -- correction opens — and without this a three-cuota rule hands out three more
  -- on top of the movement the user already has.
  v_seed := v_rule.seed_occurrence_date;

  for v_version in
    select v.*,
           lead(v.effective_from) over (order by v.effective_from) as next_from,
           row_number() over (order by v.effective_from)           as ord
      from public.recurrence_schedule_versions v
     where v.recurrence_id = p_id
     order by v.effective_from
  loop
    exit when v_rule.max_occurrences is not null and v_produced >= v_rule.max_occurrences;

    v_step := case v_version.interval_unit
                when 'day'   then make_interval(days   => v_version.interval_count)
                when 'week'  then make_interval(weeks  => v_version.interval_count)
                when 'month' then make_interval(months => v_version.interval_count)
                when 'year'  then make_interval(years  => v_version.interval_count)
              end;
    if v_step is null then
      raise exception 'unknown schedule: % every %', v_version.interval_unit, v_version.interval_count
        using errcode = 'check_violation';
    end if;

    -- The earliest of the three ends.
    v_to := p_today;
    if v_version.effective_until is not null and v_version.effective_until < v_to then
      v_to := v_version.effective_until;
    end if;
    v_next := v_version.next_from;
    if v_next is not null and (v_next - 1) < v_to then
      v_to := v_next - 1;
    end if;

    -- How many steps could possibly fit, so the series is bounded by the rule's
    -- own life instead of a guessed constant.
    v_span := greatest(0, (v_to - v_version.anchor_date)) + 1;
    v_span := case v_version.interval_unit
                when 'day'   then v_span / v_version.interval_count
                when 'week'  then v_span / (v_version.interval_count * 7)
                when 'month' then v_span / (v_version.interval_count * 28)
                when 'year'  then v_span / (v_version.interval_count * 365)
              end + 2;

    -- The positions already spent before this version took effect. Only for the
    -- first one: later versions start where the previous stopped counting.
    if v_version.ord = 1 then
      select count(*) into v_produced
        from generate_series(0, v_span) n
       where (v_version.anchor_date + (v_step * n))::date < v_version.effective_from
         and (v_rule.end_date is null
              or (v_version.anchor_date + (v_step * n))::date <= v_rule.end_date);

      -- Counted there already, or counted here — once either way.
      select v_seed is not null and exists (
        select 1 from generate_series(0, v_span) n
         where (v_version.anchor_date + (v_step * n))::date = v_seed
           and (v_version.anchor_date + (v_step * n))::date < v_version.effective_from
      ) into v_prefix;
      v_upfront := v_seed is not null and not v_prefix;
      if v_upfront then
        v_produced := v_produced + 1;
      end if;
    end if;

    continue when v_version.effective_from > v_to;

    select count(*) into v_count
      from generate_series(0, v_span) n
      cross join lateral (select (v_version.anchor_date + (v_step * n))::date as d) x
     where d >= v_version.effective_from
       and d <= v_to
       and (v_rule.end_date is null or d <= v_rule.end_date)
       and not (v_upfront and d = v_seed)
       and not exists (
         select 1 from public.recurrence_pauses ps
          where ps.recurrence_id = p_id
            -- ── THE ONE CHANGE 0071 MAKES ───────────────────────────────
            -- `>` and not `>=`: the day a pause was opened still belongs to the
            -- calendar. An occurrence that fell that day was produced BEFORE the
            -- user paused — the instance row proves it — and a pause must not
            -- take away a position the rule already spent.
            and d > ps.paused_from
            and (ps.resumed_at is null or d < ps.resumed_at)
       );

    v_produced := v_produced + v_count;
  end loop;

  -- No versions at all: the loop never ran, and the seed is still spent.
  if not exists (
    select 1 from public.recurrence_schedule_versions where recurrence_id = p_id
  ) then
    v_produced := case when v_seed is null then 0 else 1 end;
  end if;

  -- ═════════════════════════════════════════════════════════════════════════
  -- UNA POSICIÓN SE GASTA AL LLEGAR SU FECHA **O** AL RESOLVERSE ANTES.
  -- ═════════════════════════════════════════════════════════════════════════
  --
  -- Todo lo contado arriba está fechado hasta `p_today` (cada versión corta en
  -- `v_to`, que nunca pasa de ahí). Lo que falta son los vencimientos ya
  -- resueltos cuya fecha TODAVÍA NO LLEGÓ: registrar el pago del 23 el día 3 los
  -- produce, y sin ellos la regla muestra «0 de 3» con uno de los tres pagado.
  --
  -- LOS DOS CONJUNTOS SON DISJUNTOS POR CONSTRUCCIÓN —uno termina en `p_today` y
  -- el otro empieza estrictamente después—, y por eso la unión se puede sumar.
  -- Es también la razón de que el caminante no se toque: extenderlo más allá de
  -- hoy haría que la generación empezara a materializar ocurrencias futuras.
  --
  --   distinct   dos filas no pueden compartir `due_date` (índice único parcial
  --              de 0064), pero el conteo no depende de ese índice para ser
  --              correcto.
  --   <> v_seed  la semilla ya se contó arriba por sí misma; sumarla acá contaría
  --              el mismo compromiso dos veces.
  --   status     'confirmed' y 'skipped' son las dos formas de estar resuelta.
  --              'pending' no gasta nada: devolver una ocurrencia a revisión
  --              antes de su fecha libera la posición, y eso es correcto.
  select count(distinct i.due_date) into v_ahead
    from public.recurrence_instances i
   where i.recurrence_id = p_id
     and i.status in ('confirmed', 'skipped')
     and i.due_date is not null
     and i.due_date > p_today
     and (v_seed is null or i.due_date <> v_seed);

  v_produced := v_produced + coalesce(v_ahead, 0);

  if v_rule.max_occurrences is not null and v_produced > v_rule.max_occurrences then
    v_produced := v_rule.max_occurrences;
  end if;
  return v_produced;
end $$;

--
-- Name: recurrence_positions_spent_batch(uuid[], date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_positions_spent_batch(p_ids uuid[], p_today date) RETURNS TABLE(recurrence_id uuid, positions_spent integer)
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  -- The join against `recurrences` is what applies RLS: an id the caller cannot
  -- see produces no row, rather than producing a count. `p_today` travels
  -- unchanged — the AR financial date is the caller's to decide, never
  -- `current_date`, which on Supabase is UTC and moves the boundary by 3 hours.
  select r.id, public.recurrence_positions_spent(r.id, p_today)
    from public.recurrences r
   where r.id = any(p_ids)
$$;

--
-- Name: recurrence_reconstruct_from_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_reconstruct_from_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
begin
  if TG_OP = 'UPDATE' then
    -- The seed occurrence is an identity, not a setting. Nothing may move it —
    -- there is no correct new value, because the movement it names does not
    -- change. Checked before the floor, since the floor's exception rests on it.
    if NEW.seed_occurrence_date is distinct from OLD.seed_occurrence_date then
      raise exception
        'seed_occurrence_date is immutable: rule % covers occurrence %, and the write tried to move it to %.',
        OLD.id, OLD.seed_occurrence_date, NEW.seed_occurrence_date
        using errcode = '23514';
    end if;

    -- THE LINK IS SET AT BIRTH AND CAN ONLY BE CUT. With the seed date frozen
    -- above, a client that could attach a link afterwards — or point it at a
    -- different movement — would produce exactly the row the CHECK forbids or,
    -- worse, one that satisfies it while naming the wrong occurrence: a rule
    -- claiming to cover a date some unrelated movement has nothing to do with.
    -- ONE transition stays open, and it is the one 0065 makes: cutting it.
    if NEW.created_from_transaction_id is distinct from OLD.created_from_transaction_id
       and not (OLD.created_from_transaction_id is not null
                and NEW.created_from_transaction_id is null)
    then
      raise exception
        'created_from_transaction_id cannot be introduced or replaced: rule % was seeded by %, and the write tried to point it at %. Only unlinking is allowed.',
        OLD.id, OLD.created_from_transaction_id, NEW.created_from_transaction_id
        using errcode = '23514';
    end if;

    if NEW.reconstruct_from is distinct from OLD.reconstruct_from
       -- ONE transition is allowed, and it is not an edit: RELEASING THE FLOOR A
       -- DELETED FUTURE SEED LEFT BEHIND.
       --
       -- A rule created from a movement has its floor set to that movement's
       -- date, because the movement IS that occurrence. Delete the movement and
       -- keep the rule and the premise is gone — but with the floor frozen the
       -- generator would never produce it, so the period the movement was
       -- covering disappears (the orphan defect 0053 repairs, which used to be
       -- repaired by clearing the cursor the generator no longer reads).
       --
       -- Every clause below is load-bearing, and together they describe that one
       -- situation and nothing else:
       --   · the floor moves back by EXACTLY ONE DAY, to the day before the seed
       --     occurrence, which is the floor the rule would have had with no seed
       --     at all. It cannot reach any further back, so an occurrence hidden
       --     before it stays hidden and the reconstruction cannot be widened;
       --   · the floor being released is the one the SEED established
       --     (`OLD.reconstruct_from = OLD.seed_occurrence_date`);
       --   · `start_date` does not move in the same write. Redundant now that the
       --     target is pinned to an immutable column, and kept anyway: it costs
       --     nothing and keeps the permission as narrow as it was;
       --   · the seed occurrence is still in the FUTURE. This is what keeps
       --     `acceptRecurrenceSuggestion` out: it produces the same floor shape,
       --     but from the last date DETECTION SAW, always in the past — and there
       --     the movement really does exist, so releasing would duplicate it;
       --   · the rule WAS seeded and is no longer, in this very write. Requiring
       --     the seed to have existed is what makes this a repair rather than a
       --     transition any rule can reach: without it, a rule that never had a
       --     seed could be walked into the same shape and then released, and the
       --     exception would stop describing the situation it exists for.
       and not (
            NEW.reconstruct_from = OLD.seed_occurrence_date - 1
        and OLD.reconstruct_from = OLD.seed_occurrence_date
        and NEW.start_date = OLD.start_date
        and OLD.seed_occurrence_date > (now() at time zone 'America/Argentina/Buenos_Aires')::date
        and OLD.created_from_transaction_id is not null
        and NEW.created_from_transaction_id is null
       )
    then
      raise exception
        'reconstruct_from is immutable: rule % has floor %, and the write tried to move it to %.',
        OLD.id, OLD.reconstruct_from, NEW.reconstruct_from
        using errcode = '23514';
    end if;
    return NEW;
  end if;

  -- Derived, never taken from the client: a rule seeded by a movement covers the
  -- occurrence that movement is dated on, and one that was not seeded covers
  -- nothing. This is the only write that ever sets it.
  NEW.seed_occurrence_date := case
    when NEW.created_from_transaction_id is not null then NEW.start_date
    else null
  end;

  NEW.reconstruct_from := case
    when NEW.status = 'paused'               then (now() at time zone 'America/Argentina/Buenos_Aires')::date
    when NEW.last_generated_date is not null then NEW.last_generated_date
    -- With no cursor the first occurrence lands ON start_date, and the
    -- contract generates strictly after the floor.
    else NEW.start_date - 1
  end;
  return NEW;
end $$;

--
-- Name: recurrence_resolve_schedule_effective_from(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_resolve_schedule_effective_from() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  today  date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  chosen text;
begin
  if TG_OP = 'INSERT' then
    NEW.schedule_effective_from := NEW.start_date;
    -- A rule's first schedule has nothing behind it.
    NEW.schedule_positions_before := 0;
    return NEW;
  end if;

  -- THE COLUMN BELONGS TO THE TRIGGER. Whatever the client sent is discarded
  -- before anything else: a floor a client could move is a floor that stops
  -- meaning anything, and this one decides which occurrences exist. Column-level
  -- privileges would say it more declaratively, but they would also block the
  -- RPC, which runs as the caller on purpose.
  NEW.schedule_effective_from := OLD.schedule_effective_from;
  NEW.schedule_positions_before := OLD.schedule_positions_before;

  if NEW.start_date is distinct from OLD.start_date then
    -- THE ANSWER IS REQUIRED. Moving the anchor is ambiguous by nature: the
    -- cycle in flight may already be settled or not, and the database cannot
    -- tell. Inferring it is what produced two salaries in one month.
    chosen := nullif(current_setting('grana.schedule_effective_from', true), '');
    if chosen is null then
      raise exception 'moving a recurrence anchor needs the effective date the user chose — use update_recurrence_schedule()'
        using errcode = 'check_violation';
    end if;
    if chosen::date < today then
      raise exception 'the chosen effective date % is in the past: a schedule cannot start ruling backwards', chosen
        using errcode = 'check_violation';
    end if;
    NEW.schedule_effective_from := chosen::date;
    -- What the cap had already spent when the outgoing schedule stopped — which
    -- is `least(today, chosen - 1)`, the very day the AFTER trigger is about to
    -- close it on. Asked BEFORE that close, so the outgoing version still
    -- describes its own stretch; asked as of the day it stops, so the gap it
    -- leaves behind contributes nothing.
    NEW.schedule_positions_before := public.recurrence_positions_before(
      NEW.id, chosen::date, NEW.start_date,
      NEW.interval_count, NEW.interval_unit, NEW.seed_occurrence_date,
      NEW.max_occurrences, NEW.end_date);

  elsif NEW.interval_count is distinct from OLD.interval_count
     or NEW.interval_unit  is distinct from OLD.interval_unit then
    -- A frequency change keeps the behaviour it always had: it rules from today,
    -- or from the start for a rule that has not begun. Nothing is ambiguous here
    -- — the anchor does not move, so no cycle can be served twice.
    NEW.schedule_effective_from := greatest(today, NEW.start_date);
    NEW.schedule_positions_before := public.recurrence_positions_before(
      NEW.id, greatest(today, NEW.start_date), NEW.start_date,
      NEW.interval_count, NEW.interval_unit, NEW.seed_occurrence_date,
      NEW.max_occurrences, NEW.end_date);
  end if;

  return NEW;
end $$;

--
-- Name: recurrence_split_matches(uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_split_matches(p_transaction_id uuid, p_default_split jsonb) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  select not exists (
    (select (s.user_id)::text as u, s.percentage::numeric as p
       from public.shared_expense_split s
      where s.transaction_id = p_transaction_id
     except
     select d.value ->> 'user_id', (d.value ->> 'percentage')::numeric
       from jsonb_array_elements(coalesce(p_default_split, '[]'::jsonb)) d)
    union all
    (select d.value ->> 'user_id', (d.value ->> 'percentage')::numeric
       from jsonb_array_elements(coalesce(p_default_split, '[]'::jsonb)) d
     except
     select (s.user_id)::text, s.percentage::numeric
       from public.shared_expense_split s
      where s.transaction_id = p_transaction_id)
  );
$$;

--
-- Name: recurrence_step_interval(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_step_interval(p_interval_unit text, p_interval_count integer) RETURNS interval
    LANGUAGE sql IMMUTABLE
    AS $$
  select case p_interval_unit
           when 'day'   then make_interval(days   => p_interval_count)
           when 'week'  then make_interval(weeks  => p_interval_count)
           when 'month' then make_interval(months => p_interval_count)
           when 'year'  then make_interval(years  => p_interval_count)
         end;
$$;

--
-- Name: recurrence_sync_schedule_and_pauses(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_sync_schedule_and_pauses() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  opens date;
begin
  if TG_OP = 'INSERT' then
    insert into public.recurrence_schedule_versions
      (recurrence_id, user_id, effective_from, interval_count, interval_unit, anchor_date, is_assumed)
    values
      (NEW.id, NEW.user_id, NEW.start_date, NEW.interval_count, NEW.interval_unit, NEW.start_date, false)
    on conflict (recurrence_id, effective_from) do nothing;

    if NEW.status = 'paused' then
      insert into public.recurrence_pauses (recurrence_id, user_id, paused_from)
      values (NEW.id, NEW.user_id, today)
      on conflict do nothing;
    end if;

    return NEW;
  end if;

  if NEW.interval_count is distinct from OLD.interval_count
     or NEW.interval_unit  is distinct from OLD.interval_unit
     or NEW.start_date    is distinct from OLD.start_date then

    opens := NEW.schedule_effective_from;

    -- Versions that HAVE NOT COME INTO EFFECT YET are replaced, not kept (0064).
    delete from public.recurrence_schedule_versions
     where recurrence_id = NEW.id and effective_from > today;

    -- CLOSE THE OUTGOING ONE — the one RULING, and only that one.
    --
    -- `effective_until` is inclusive, so a new version starting today means the
    -- old one ends yesterday; one starting later leaves a gap that produces
    -- nothing. Without this the old schedule keeps firing through the gap and
    -- the duplicate comes back a cycle later, on the old date — the 8th of
    -- October behind a correction that starts on the 10th.
    --
    -- THE `order by ... limit 1` IS THE POINT. Closing every version that began
    -- before today would rewrite the ends of versions already closed, and a
    -- second edit made DURING a gap would push a closed version's end forward to
    -- today — reopening the stretch the first edit had shut and producing the
    -- dates it excluded. Only the version in force is being replaced; the ones
    -- before it describe stretches that already happened.
    update public.recurrence_schedule_versions v
       set effective_until = least(today, opens - 1)
     where v.id = (
       select ruling.id
         from public.recurrence_schedule_versions ruling
        where ruling.recurrence_id = NEW.id
          and ruling.effective_from <= today
          and (ruling.effective_until is null or ruling.effective_until >= today)
        order by ruling.effective_from desc
        limit 1
     )
       and least(today, opens - 1) >= v.effective_from;

    insert into public.recurrence_schedule_versions
      (recurrence_id, user_id, effective_from, interval_count, interval_unit, anchor_date, is_assumed)
    values
      (NEW.id, NEW.user_id, opens, NEW.interval_count, NEW.interval_unit, NEW.start_date, false)
    on conflict (recurrence_id, effective_from) do update
      set interval_count  = excluded.interval_count,
          interval_unit   = excluded.interval_unit,
          anchor_date     = excluded.anchor_date,
          effective_until = null,
          is_assumed      = false;
  end if;

  if OLD.status is distinct from NEW.status then
    if NEW.status = 'paused' then
      insert into public.recurrence_pauses (recurrence_id, user_id, paused_from)
      values (NEW.id, NEW.user_id, today)
      on conflict do nothing;
    elsif OLD.status = 'paused' then
      update public.recurrence_pauses
         set resumed_at = greatest(today, paused_from)
       where recurrence_id = NEW.id and resumed_at is null;
    end if;
  end if;

  return NEW;
end $$;

--
-- Name: recurrence_unlink_movement(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recurrence_unlink_movement(p_instance_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_uid      uuid := public.current_user_id();
  v_instance public.recurrence_instances;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'GRN10';
  end if;

  select * into v_instance from public.recurrence_instances
   where id = p_instance_id and user_id = v_uid for update;
  if not found then
    raise exception 'instance_not_found' using errcode = 'GRN10';
  end if;

  -- Desvincular se ofrece SÓLO sobre lo que el usuario vinculó. Deshacer un pago
  -- que la recurrencia creó significa borrar ese movimiento, que es otra
  -- operación y tiene su propio alcance (#104).
  if v_instance.resolution_kind is distinct from 'linked' then
    raise exception 'not_linked' using errcode = 'GRN15';
  end if;

  -- Si vincular convirtió el movimiento, desvincular revierte la conversión. Si
  -- ya era compartido, no hubo conversión y no hay nada que revertir.
  if v_instance.linked_conversion then
    perform public.unshare_movement(v_instance.confirmed_transaction_id);
  end if;

  update public.recurrence_instances
     set status = 'pending',
         confirmed_transaction_id = null,
         resolution_kind = null,
         linked_conversion = false,
         resolved_at = null
   where id = p_instance_id;
end $$;

--
-- Name: register_settlement(uuid, numeric, text, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_settlement(p_account_id uuid, p_amount numeric, p_currency text, p_date date) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid       uuid := auth.uid();
  v_household uuid;
  v_partner   uuid;
  v_mov_id    uuid;
  v_settle_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount';
  end if;

  -- Caller's active household (at most one, by invariant) with a partner.
  select m.household_id into v_household
    from public.household_member m
    join public.household h on h.id = m.household_id
   where m.user_id = v_uid and h.is_active;
  if v_household is null then
    raise exception 'no_active_household';
  end if;

  select user_id into v_partner
    from public.household_member
   where household_id = v_household and user_id <> v_uid;
  if v_partner is null then
    raise exception 'household_incomplete';
  end if;

  -- The source account must belong to the caller.
  if not exists (select 1 from public.accounts where id = p_account_id and user_id = v_uid) then
    raise exception 'account_not_owned';
  end if;

  -- Payer leg: a settlement-type movement that debits the payer's account.
  insert into public.transactions (
    user_id, account_id, type, settlement_direction,
    amount, currency_code, date, category_id
  ) values (
    v_uid, p_account_id, 'settlement', 'out',
    p_amount, p_currency, p_date, null
  )
  returning id into v_mov_id;

  insert into public.settlement (
    household_id, payer_id, payer_movement_id, receiver_id,
    amount, currency_code, status
  ) values (
    v_household, v_uid, v_mov_id, v_partner,
    p_amount, p_currency, 'pending_receipt'
  )
  returning id into v_settle_id;

  return v_settle_id;
end;
$$;

--
-- Name: reverse_settlement(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reverse_settlement(p_settlement_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_household     uuid;
  v_payer         uuid;
  v_receiver      uuid;
  v_amount        numeric(18,2);
  v_currency      text;
  v_payer_mov     uuid;
  v_receiver_mov  uuid;
  v_status        text;
  v_payer_acct    uuid;
  v_receiver_acct uuid;
  v_today         date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_p_in          uuid;
  v_r_out         uuid;
begin
  select household_id, payer_id, receiver_id, amount, currency_code,
         payer_movement_id, receiver_movement_id, status
    into v_household, v_payer, v_receiver, v_amount, v_currency,
         v_payer_mov, v_receiver_mov, v_status
    from public.settlement where id = p_settlement_id;
  if not found then
    raise exception 'settlement % not found', p_settlement_id;
  end if;

  if not exists (
    select 1 from public.household_member
     where household_id = v_household and user_id = auth.uid()
  ) then
    raise exception 'not authorized to reverse this settlement';
  end if;
  if v_status <> 'completed' then
    raise exception 'only a completed settlement can be reversed';
  end if;
  if v_receiver_mov is null then
    raise exception 'settlement % has no receiver leg', p_settlement_id;
  end if;

  -- Restore the SAME accounts the original legs hit.
  select account_id into v_payer_acct    from public.transactions where id = v_payer_mov;
  select account_id into v_receiver_acct  from public.transactions where id = v_receiver_mov;

  -- Counter legs (opposite direction): payer gets the money back ('in'),
  -- receiver gives it back ('out'). Settlement-type → hits disponible, excluded
  -- from spending/income analytics.
  insert into public.transactions (
    user_id, account_id, type, settlement_direction, amount, currency_code, date, category_id
  ) values (
    v_payer, v_payer_acct, 'settlement', 'in', v_amount, v_currency, v_today, null
  ) returning id into v_p_in;

  insert into public.transactions (
    user_id, account_id, type, settlement_direction, amount, currency_code, date, category_id
  ) values (
    v_receiver, v_receiver_acct, 'settlement', 'out', v_amount, v_currency, v_today, null
  ) returning id into v_r_out;

  -- Preserve the original, marked reversed (NOT deleted).
  update public.settlement
     set status = 'reversed', reversed_at = now()
   where id = p_settlement_id;

  -- Counter-entry settlement row: swapped direction, linked to the original.
  insert into public.settlement (
    household_id, payer_id, payer_movement_id, receiver_id, receiver_movement_id,
    amount, currency_code, status, resolved_at, reverses_settlement_id
  ) values (
    v_household, v_receiver, v_r_out, v_payer, v_p_in,
    v_amount, v_currency, 'contra', now(), p_settlement_id
  );
end;
$$;

--
-- Name: revert_card_period_payment(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.revert_card_period_payment(p_period_id uuid, p_group_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid             uuid := auth.uid();
  v_account_id      uuid;
  v_start_date      date;
  v_owner           uuid;
  v_blocking        date;
  v_latest_group    uuid;
  v_was_settled     boolean;
  v_stamp_tx        uuid;
  v_link_known      boolean;
  v_candidates      uuid[];
  v_stamp_status    text;
  v_tx_ids          uuid[];
  v_reverted        jsonb;
  v_movements       int := 0;
  v_charges_deleted int := 0;
  v_stamp_charged   boolean := false;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select cp.account_id, cp.start_date into v_account_id, v_start_date
    from public.card_periods cp where cp.id = p_period_id for update;
  if not found then
    raise exception 'period_not_found';
  end if;

  select a.user_id into v_owner from public.accounts a where a.id = v_account_id;
  if v_owner is distinct from v_uid then
    raise exception 'not_owner';
  end if;

  if not exists (select 1 from public.period_payments where period_id = p_period_id) then
    raise exception 'period_not_paid';
  end if;

  select cp.end_date into v_blocking
    from public.card_periods cp
   where cp.account_id = v_account_id
     and cp.start_date > v_start_date
     and exists (select 1 from public.period_payments pp2 where pp2.period_id = cp.id)
   order by cp.start_date asc
   limit 1;

  if v_blocking is not null then
    raise exception
      'cannot revert payment of period % while a later period (closing %) has payments',
      p_period_id, v_blocking
      using errcode = 'GRN02', detail = v_blocking::text;
  end if;

  select pp.payment_group_id into v_latest_group
    from public.period_payments pp
   where pp.period_id = p_period_id
   order by pp.created_at desc, pp.id desc
   limit 1;

  if p_group_id is not null and p_group_id is distinct from v_latest_group then
    raise exception 'not_latest_payment_group';
  end if;

  select coalesce(sum(p.pending), 0) = 0
    into v_was_settled
    from public.card_period_pending(p_period_id) p;

  select pp.stamp_tax_transaction_id, bool_and(pp.stamp_tax_link_known)
    into v_stamp_tx, v_link_known
    from public.period_payments pp
   where pp.period_id = p_period_id
     and pp.stamp_tax_transaction_id is not null
     and (p_group_id is null or pp.payment_group_id = p_group_id)
   group by pp.stamp_tax_transaction_id
   limit 1;

  select
    jsonb_agg(jsonb_build_object(
      'amount', x.amount, 'currency_code', x.currency_code, 'account_name', x.account_name
    )),
    array_agg(distinct x.id)
    into v_reverted, v_tx_ids
    from (
      select distinct t.id, t.amount, t.currency_code, a.name as account_name
        from public.period_payments pp
        join public.transactions t on t.id = pp.transaction_id
        join public.accounts a on a.id = t.account_id
       where pp.period_id = p_period_id
         and (p_group_id is null or pp.payment_group_id = p_group_id)
    ) x;

  -- (a) Las patas primero: liberan el FK RESTRICT que protege al gasto.
  delete from public.period_payments
   where period_id = p_period_id
     and (p_group_id is null or payment_group_id = p_group_id);

  -- (b) Los consumos vuelven a `pending` solo si el barrido había ocurrido.
  if v_was_settled then
    update public.transactions
       set status = 'pending'
     where card_period_id = p_period_id
       and status = 'paid';
    get diagnostics v_movements = row_count;
  end if;

  -- (c0) Los impuestos vinculados. Borrar el movimiento borra el vínculo por cascada.
  -- Un impuesto borrado a mano antes ya no tiene vínculo: no hay nada que fallar.
  select exists (
    select 1 from public.period_payment_charges c
     where c.period_id = p_period_id
       and c.kind = 'stamp_ars'
       and (p_group_id is null or c.payment_group_id = p_group_id)
  ) into v_stamp_charged;

  with deleted as (
    delete from public.transactions t
     using public.period_payment_charges c
     where c.transaction_id = t.id
       and c.period_id = p_period_id
       and (p_group_id is null or c.payment_group_id = p_group_id)
    returning t.id
  )
  select count(*) into v_charges_deleted from deleted;

  -- Los impuestos también habían sido barridos: no son movimientos que "vuelven".
  if v_was_settled then
    v_movements := greatest(v_movements - v_charges_deleted, 0);
  end if;

  -- (c) El sello de pagos anteriores, por el vínculo explícito o —solo en pagos
  -- pre-0050— por heurística. Sin cambios respecto de 0061.
  if v_stamp_charged then
    v_stamp_status := 'deleted';
  elsif v_stamp_tx is not null then
    delete from public.transactions where id = v_stamp_tx;
    v_stamp_status := 'deleted';
    v_movements := greatest(v_movements - 1, 0);
  elsif coalesce(v_link_known, true) then
    v_stamp_status := 'none';
  else
    select array_agg(t.id) into v_candidates
      from public.transactions t
      join public.subcategories s on s.id = t.subcategory_id
     where t.card_period_id = p_period_id
       and s.canonical_name = 'impuesto-de-sellos';

    if v_candidates is null then
      v_stamp_status := 'none';
    elsif array_length(v_candidates, 1) = 1 then
      delete from public.transactions where id = v_candidates[1];
      v_stamp_status := 'deleted';
      v_movements := greatest(v_movements - 1, 0);
    else
      v_stamp_status := 'ambiguous';
    end if;
  end if;

  -- (d) Los débitos de las patas revertidas.
  delete from public.transactions where id = any(v_tx_ids);

  return jsonb_build_object(
    'reverted',           coalesce(v_reverted, '[]'::jsonb),
    'movements_reverted', v_movements,
    'stamp_tax',          coalesce(v_stamp_status, 'none'),
    'charges_deleted',    v_charges_deleted,
    'fully_reverted',     p_group_id is null
  );
end;
$$;

--
-- Name: settlement; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.settlement (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    household_id uuid NOT NULL,
    payer_id uuid NOT NULL,
    payer_movement_id uuid NOT NULL,
    receiver_id uuid NOT NULL,
    receiver_movement_id uuid,
    amount numeric(18,2) NOT NULL,
    currency_code text NOT NULL,
    status text DEFAULT 'pending_receipt'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    reversed_at timestamp with time zone,
    reverses_settlement_id uuid,
    CONSTRAINT chk_settlement_amount_positive CHECK ((amount > (0)::numeric)),
    CONSTRAINT chk_settlement_currency CHECK ((currency_code = ANY (ARRAY['ARS'::text, 'USD'::text]))),
    CONSTRAINT chk_settlement_distinct CHECK ((payer_id <> receiver_id)),
    CONSTRAINT chk_settlement_status CHECK ((status = ANY (ARRAY['pending_receipt'::text, 'completed'::text, 'reversed'::text, 'contra'::text])))
);

--
-- Name: settlement_is_live(public.settlement); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.settlement_is_live(s public.settlement) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  select s.status in ('completed', 'pending_receipt')
      or (
        s.status = 'reversed'
        and not exists (
          select 1
            from public.settlement c
           where c.reverses_settlement_id = s.id
             and c.status = 'contra'
        )
      );
$$;

--
-- Name: settlements_blocking_movement(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.settlements_blocking_movement(p_transaction_id uuid) RETURNS TABLE(id uuid, status text, payer_id uuid)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
-- Las columnas de salida se llaman como las de `settlement`, y adentro del
-- cuerpo eso es ambiguo. Que gane la columna: es lo que se está devolviendo.
#variable_conflict use_column
declare
  v_tx public.transactions;
begin
  select * into v_tx from public.transactions where id = p_transaction_id;
  if not found or v_tx.household_id is null then
    return;
  end if;

  if v_tx.user_id is distinct from auth.uid()
     and not (v_tx.is_shared and public.is_household_member(v_tx.household_id)) then
    return;
  end if;

  return query
    select s.id, s.status, s.payer_id
      from public.settlements_covering(
        v_tx.household_id, v_tx.currency_code, coalesce(v_tx.due_date, v_tx.date)
      ) s;
end;
$$;

--
-- Name: settlements_covering(uuid, text, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.settlements_covering(p_household_id uuid, p_currency_code text, p_from date) RETURNS SETOF public.settlement
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
  select s.*
    from public.settlement s
    join public.transactions pm on pm.id = s.payer_movement_id
   where s.household_id = p_household_id
     and s.currency_code = p_currency_code
     and pm.date >= p_from
     and public.settlement_is_live(s);
$$;

--
-- Name: trg_fn_block_shared_delete_with_settlement(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_block_shared_delete_with_settlement() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
begin
  -- Sólo las filas que cargan deuda (splits) pueden reescribir historia
  -- liquidada. Exime al padre de cuotas y a las patas de liquidación, y usa la
  -- fecha de cada fila.
  if OLD.is_shared
     and OLD.household_id is not null
     and exists (select 1 from public.shared_expense_split where transaction_id = OLD.id)
     and exists (
       select 1 from public.settlements_covering(
         OLD.household_id, OLD.currency_code, coalesce(OLD.due_date, OLD.date)
       )
     ) then
    raise exception
      'cannot delete shared movement % covered by a later settlement in household %',
      OLD.id, OLD.household_id
      using errcode = 'GRN01';
  end if;
  return OLD;
end;
$$;

--
-- Name: trg_fn_block_unshare_with_settlement(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_block_unshare_with_settlement() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
begin
  if OLD.household_id is not null
     and exists (select 1 from public.shared_expense_split where transaction_id = OLD.id)
     and exists (
       select 1 from public.settlements_covering(
         OLD.household_id, OLD.currency_code, coalesce(OLD.due_date, OLD.date)
       )
     ) then
    raise exception
      'cannot unshare movement % covered by a later settlement in household %',
      OLD.id, OLD.household_id
      using errcode = 'GRN01';
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_category_household_cascades(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_category_household_cascades() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  if NEW.household_id is not null
     and NEW.household_id is distinct from OLD.household_id then
    update public.subcategories s
       set household_id = NEW.household_id
     where s.category_id = NEW.id
       and s.user_id is not null
       and s.household_id is distinct from NEW.household_id;
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_credit_initial_balance(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_credit_initial_balance() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_account_type TEXT;
BEGIN
  SELECT type::text INTO v_account_type
    FROM public.accounts
   WHERE id = NEW.account_id;

  IF v_account_type = 'credit' AND NEW.initial_balance <> 0 THEN
    RAISE EXCEPTION
      'chk_credit_initial_balance: initial_balance must be 0 for credit accounts, got %',
      NEW.initial_balance;
  END IF;

  RETURN NEW;
END;
$$;

--
-- Name: trg_fn_credit_transaction_invariants(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_credit_transaction_invariants() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_account_type TEXT;
BEGIN
  -- Parent rows are off-ledger; skip all credit invariant checks
  IF NEW.is_parent = true THEN
    RETURN NEW;
  END IF;

  -- Resolve account type when account_id is set
  IF NEW.account_id IS NOT NULL THEN
    SELECT type::text INTO v_account_type
      FROM public.accounts
     WHERE id = NEW.account_id;
  END IF;

  IF v_account_type = 'credit' AND NEW.type::text = 'expense' THEN
    -- I-CRED-6: must have card_period_id and valid status
    IF NEW.card_period_id IS NULL THEN
      RAISE EXCEPTION 'I-CRED-6: credit card expense must have card_period_id set';
    END IF;
    IF NEW.status IS NULL OR NEW.status NOT IN ('pending', 'paid') THEN
      RAISE EXCEPTION
        'I-CRED-6: credit card expense status must be ''pending'' or ''paid'', got: %',
        NEW.status;
    END IF;
    -- I-CRED-11 (relaxed): fx is optional on non-ARS credit expenses; the real
    -- conversion happens at statement payment. When present it must be > 0.
    IF NEW.currency_code <> 'ARS' THEN
      IF NEW.fx_rate_to_ars IS NOT NULL AND NEW.fx_rate_to_ars <= 0 THEN
        RAISE EXCEPTION
          'I-CRED-11: fx_rate_to_ars must be > 0 when set, got: %',
          NEW.fx_rate_to_ars;
      END IF;
    ELSE
      -- ARS credit expense must NOT have fx_rate_to_ars
      IF NEW.fx_rate_to_ars IS NOT NULL THEN
        RAISE EXCEPTION
          'I-CRED-11: ARS credit card expense must have fx_rate_to_ars = NULL';
      END IF;
    END IF;
  ELSIF NEW.type::text = 'expense' THEN
    -- Non-credit expense: fx allowed (statement payments persist the
    -- payment-day rate); must be > 0 when present.
    IF NEW.fx_rate_to_ars IS NOT NULL AND NEW.fx_rate_to_ars <= 0 THEN
      RAISE EXCEPTION
        'I-CRED-11: fx_rate_to_ars must be > 0 when set, got: %',
        NEW.fx_rate_to_ars;
    END IF;
  ELSE
    -- Non-expense transaction must NOT have fx_rate_to_ars
    IF NEW.fx_rate_to_ars IS NOT NULL THEN
      RAISE EXCEPTION
        'I-CRED-11: fx_rate_to_ars must be NULL for non-expense transactions';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

--
-- Name: trg_fn_household_member_max_two(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_household_member_max_two() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
declare
  v_count int;
begin
  select count(*) into v_count
    from public.household_member
   where household_id = NEW.household_id;
  if v_count >= 2 then
    raise exception 'household % already has the maximum of 2 members', NEW.household_id;
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_no_splits_when_unshared(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_no_splits_when_unshared() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if exists (
    select 1 from public.shared_expense_split where transaction_id = NEW.id
  ) then
    raise exception 'transaction % was unshared but still has splits', NEW.id;
  end if;
  return null;
end;
$$;

--
-- Name: trg_fn_occurrence_back_to_review(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_occurrence_back_to_review() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_rule public.recurrences;
begin
  select * into v_rule from public.recurrences where id = NEW.recurrence_id;
  if not found then
    return NEW;
  end if;

  NEW.description    := v_rule.description;
  NEW.category_id    := v_rule.category_id;
  NEW.subcategory_id := v_rule.subcategory_id;
  NEW.account_id     := v_rule.account_id;
  NEW.amount         := v_rule.amount;
  return NEW;
end $$;

--
-- Name: trg_fn_one_active_household_per_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_one_active_household_per_user() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if exists (
    select 1 from public.household_member m
      join public.household h on h.id = m.household_id
     where m.user_id = NEW.user_id and h.is_active
  ) then
    raise exception 'user % already belongs to an active household', NEW.user_id;
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_period_payment_amount_matches(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_period_payment_amount_matches() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_tx_id     uuid := coalesce(NEW.transaction_id, OLD.transaction_id);
  v_tx_amount numeric(18,2);
  v_sum       numeric(18,2);
begin
  select t.amount into v_tx_amount from public.transactions t where t.id = v_tx_id;
  -- La transacción se borró en esta misma operación (una reversión): nada que atar.
  if not found then
    return null;
  end if;

  select coalesce(sum(
           case when pp.settles_currency = 'USD' and pp.fx_rate_to_ars is not null
                then round(pp.settles_amount * pp.fx_rate_to_ars, 2)
                else pp.settles_amount
           end
         ), 0)
    into v_sum
    from public.period_payments pp
   where pp.transaction_id = v_tx_id
     and pp.settlement_known;

  -- Sin patas conocidas (todas legacy, o la última se revirtió): nada que verificar.
  if v_sum = 0 and not exists (
    select 1 from public.period_payments pp
     where pp.transaction_id = v_tx_id and pp.settlement_known
  ) then
    return null;
  end if;

  if v_sum <> v_tx_amount then
    raise exception
      'I-PAY-6: payment transaction amount (%) does not match the sum of its allocations (%)',
      v_tx_amount, v_sum;
  end if;

  return null;
end;
$$;

--
-- Name: trg_fn_period_payment_row_invariants(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_period_payment_row_invariants() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_tx_currency text;
  v_tx_fx       numeric(18,6);
  v_pending     numeric(18,2);
  v_other       record;
begin
  -- Una pata legacy (backfill) no declara imputación: nada que validar.
  if not NEW.settlement_known then
    return NEW;
  end if;

  -- Serializa contra cualquier otro INSERT sobre el mismo resumen.
  perform 1 from public.card_periods where id = NEW.period_id for update;

  select t.currency_code, t.fx_rate_to_ars
    into v_tx_currency, v_tx_fx
    from public.transactions t
   where t.id = NEW.transaction_id;

  if v_tx_currency is null then
    raise exception 'I-PAY-1: payment leg references a missing transaction';
  end if;

  -- ── Cruce de monedas: lista cerrada, no regla general ──────────────────────
  -- ARS→ARS y USD→USD sin cotización; ARS→USD con cotización. USD→deuda ARS se
  -- rechaza: eso es un canje de moneda, y para eso existe el movimiento `exchange`.
  if v_tx_currency = NEW.settles_currency then
    if NEW.fx_rate_to_ars is not null then
      raise exception
        'I-PAY-2: a leg settling % from a % transaction must not carry fx_rate_to_ars',
        NEW.settles_currency, v_tx_currency;
    end if;
  elsif v_tx_currency = 'ARS' and NEW.settles_currency = 'USD' then
    if NEW.fx_rate_to_ars is null then
      raise exception 'I-PAY-2: settling USD debt with an ARS transaction requires fx_rate_to_ars';
    end if;
    -- La cotización de la pata y la de su transacción son el mismo hecho.
    if v_tx_fx is distinct from NEW.fx_rate_to_ars then
      raise exception
        'I-PAY-3: leg fx_rate_to_ars (%) does not match its transaction fx_rate_to_ars (%)',
        NEW.fx_rate_to_ars, v_tx_fx;
    end if;
  else
    raise exception
      'I-PAY-2: a % transaction cannot settle % debt of a statement',
      v_tx_currency, NEW.settles_currency;
  end if;

  -- ── Pertenencia: un gasto, un resumen, un grupo ────────────────────────────
  -- La contracara de haber soltado UNIQUE(transaction_id): sin esto un mismo débito
  -- podría quedar imputado a dos resúmenes distintos.
  select pp.period_id, pp.payment_group_id, pp.fx_rate_to_ars, pp.settles_currency
    into v_other
    from public.period_payments pp
   where pp.transaction_id = NEW.transaction_id
     and pp.settlement_known
   limit 1;

  if found then
    if v_other.period_id is distinct from NEW.period_id then
      raise exception 'I-PAY-4: a payment transaction cannot be imputed to two statements';
    end if;
    if v_other.payment_group_id is distinct from NEW.payment_group_id then
      raise exception 'I-PAY-4: legs sharing a transaction must share their payment group';
    end if;
    -- Un débito ocurre un día y a un tipo de cambio: dos cotizaciones distintas dentro
    -- del mismo gasto no describen nada real.
    if NEW.settles_currency = 'USD' and v_other.settles_currency = 'USD'
       and v_other.fx_rate_to_ars is distinct from NEW.fx_rate_to_ars then
      raise exception 'I-PAY-3: legs of the same transaction must share one fx rate';
    end if;
  end if;

  -- ── El piso: ninguna pata cancela más de lo que el resumen debe ────────────
  select p.pending into v_pending
    from public.card_period_pending(NEW.period_id) p
   where p.currency_code = NEW.settles_currency;

  if NEW.settles_amount > coalesce(v_pending, 0) then
    raise exception
      'I-PAY-5: leg settles % % but only % is pending in that currency',
      NEW.settles_amount, NEW.settles_currency, coalesce(v_pending, 0)
      using errcode = 'GRN03', detail = coalesce(v_pending, 0)::text;
  end if;

  return NEW;
end;
$$;

--
-- Name: trg_fn_reimbursement_invariants(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_reimbursement_invariants() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_linked_type         text;
  v_linked_user         uuid;
  v_linked_account      uuid;
  v_linked_is_parent    boolean;
  v_linked_account_type text;
BEGIN
  IF NEW.type::text <> 'reimbursement' THEN
    RETURN NEW;
  END IF;

  -- estimated_amount is immutable after creation
  IF TG_OP = 'UPDATE' AND NEW.estimated_amount IS DISTINCT FROM OLD.estimated_amount THEN
    RAISE EXCEPTION 'reimbursement.estimated_amount is immutable';
  END IF;

  -- linked transaction must exist, be an expense, and belong to the same user
  SELECT type::text, user_id, account_id, is_parent
    INTO v_linked_type, v_linked_user, v_linked_account, v_linked_is_parent
    FROM public.transactions
   WHERE id = NEW.linked_transaction_id;

  IF v_linked_type IS NULL THEN
    RAISE EXCEPTION 'reimbursement linked_transaction_id % not found', NEW.linked_transaction_id;
  END IF;
  IF v_linked_type <> 'expense' THEN
    RAISE EXCEPTION 'reimbursement must link to an expense, linked type is %', v_linked_type;
  END IF;
  IF v_linked_user <> NEW.user_id THEN
    RAISE EXCEPTION 'reimbursement must belong to the same user as the linked expense';
  END IF;

  -- statement reimbursements require the linked expense to be on a credit card
  -- (direct credit expense, or an installment parent whose children are on a card)
  IF NEW.reimbursement_target = 'statement' THEN
    IF v_linked_is_parent THEN
      SELECT a.type::text INTO v_linked_account_type
        FROM public.transactions c
        JOIN public.accounts a ON a.id = c.account_id
       WHERE c.parent_id = NEW.linked_transaction_id
       LIMIT 1;
    ELSIF v_linked_account IS NOT NULL THEN
      SELECT type::text INTO v_linked_account_type
        FROM public.accounts WHERE id = v_linked_account;
    END IF;

    IF v_linked_account_type IS DISTINCT FROM 'credit' THEN
      RAISE EXCEPTION
        'reimbursement_target=statement requires the linked expense to be on a credit card';
    END IF;

    -- once received, a statement reimbursement must be assigned to a period
    IF NEW.received_at IS NOT NULL AND NEW.card_period_id IS NULL THEN
      RAISE EXCEPTION 'received statement reimbursement must have card_period_id set';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

--
-- Name: trg_fn_reopen_occurrence_on_delete(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_reopen_occurrence_on_delete() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_instance     public.recurrence_instances;
  v_rule_deleted boolean;
begin
  select * into v_instance
    from public.recurrence_instances
   where confirmed_transaction_id = OLD.id
   for update;
  if not found then
    return OLD;
  end if;

  select r.status = 'deleted' into v_rule_deleted
    from public.recurrences r
   where r.id = v_instance.recurrence_id;

  if v_instance.due_date is null or coalesce(v_rule_deleted, true) then
    delete from public.recurrence_instances where id = v_instance.id;
  else
    update public.recurrence_instances
       set status = 'pending',
           confirmed_transaction_id = null,
           resolution_kind = null,
           linked_conversion = false,
           resolved_at = null
     where id = v_instance.id;
  end if;

  return OLD;
end $$;

--
-- Name: trg_fn_shared_recurrence_promotes_classification(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_shared_recurrence_promotes_classification() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if NEW.household_id is not null then
    perform public.promote_classification_to_household(
      NEW.household_id, NEW.category_id, NEW.subcategory_id
    );
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_shared_row_promotes_classification(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_shared_row_promotes_classification() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if NEW.is_shared and NEW.household_id is not null then
    perform public.promote_classification_to_household(
      NEW.household_id, NEW.category_id, NEW.subcategory_id
    );
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_split_owner_is_member(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_split_owner_is_member() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if not exists (
    select 1 from public.household_member
     where household_id = NEW.household_id and user_id = NEW.user_id
  ) then
    raise exception 'split owner % is not a member of household %', NEW.user_id, NEW.household_id;
  end if;
  return NEW;
end;
$$;

--
-- Name: trg_fn_splits_sum_total(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_splits_sum_total() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
declare
  v_tx_id     uuid := coalesce(NEW.transaction_id, OLD.transaction_id);
  v_amount    numeric(18,2);
  v_is_shared boolean;
  v_sum       numeric(18,2);
  v_count     int;
begin
  -- If the transaction itself is gone (cascade delete), nothing to check.
  select amount, is_shared into v_amount, v_is_shared
    from public.transactions where id = v_tx_id;
  if not found then
    return null;
  end if;

  select coalesce(sum(amount_assigned), 0), count(*) into v_sum, v_count
    from public.shared_expense_split where transaction_id = v_tx_id;

  if v_is_shared then
    -- Shared transaction that carries splits: they must sum the amount exactly.
    -- The installment PARENT carries no splits (no split row references it), so this
    -- function is never invoked for it — it is naturally exempt.
    if v_sum <> v_amount then
      raise exception
        'shared splits for transaction % sum % but the amount is %', v_tx_id, v_sum, v_amount;
    end if;
  else
    -- Unshared transaction: no split may survive.
    if v_count > 0 then
      raise exception
        'transaction % is not shared but still has % split(s)', v_tx_id, v_count;
    end if;
  end if;
  return null;
end;
$$;

--
-- Name: trg_fn_subcategory_inherits_household(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trg_fn_subcategory_inherits_household() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_parent_household uuid;
begin
  select c.household_id into v_parent_household
    from public.categories c
   where c.id = NEW.category_id;

  if v_parent_household is not null then
    NEW.household_id := v_parent_household;
  end if;

  return NEW;
end;
$$;

--
-- Name: unshare_movement(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.unshare_movement(p_root_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_uid   uuid := public.current_user_id();
  v_owner uuid;
  v_ids   uuid[];
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Explicit ownership of the root (do NOT rely on RLS turning a foreign attempt
  -- into a zero-row "success").
  select user_id into v_owner from public.transactions where id = p_root_id;
  if not found then
    raise exception 'movement_not_found';
  end if;
  if v_owner <> v_uid then
    raise exception 'not_owner';
  end if;

  -- Affected set, derived server-side from the single root:
  --   root  ∪  installment children (parent_id = root)  ∪  reimbursements linked to any.
  with roots as (
    select p_root_id as id
    union
    select id from public.transactions
     where parent_id = p_root_id and user_id = v_uid
  )
  select array_agg(id) into v_ids from (
    select id from roots
    union
    select r.id
      from public.transactions r
      join roots on r.linked_transaction_id = roots.id
     where r.type = 'reimbursement' and r.user_id = v_uid
  ) s;

  -- Deterministic lock order to avoid deadlocks between concurrent calls.
  perform 1 from public.transactions
   where id = any(v_ids)
   order by id
   for update;

  -- Flip the flag (the BEFORE UPDATE guard aborts here if a settlement is live) and
  -- drop the splits, atomically. The deferred invariants verify at commit that no
  -- split survives on an unshared transaction.
  update public.transactions
     set is_shared = false, household_id = null
   where id = any(v_ids);

  delete from public.shared_expense_split
   where transaction_id = any(v_ids);
end;
$$;

--
-- Name: update_recurrence_schedule(uuid, jsonb, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_recurrence_schedule(p_id uuid, p_patch jsonb, p_schedule_effective_from date DEFAULT NULL::date) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_rule    public.recurrences%rowtype;
  v_next    public.recurrences%rowtype;
  v_today     date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_effective date;
  v_remaining int;
  v_ok        boolean;
begin
  -- Locked for the whole decision: the candidates are computed from the rule's
  -- own schedule, and a concurrent edit between reading it and writing would
  -- validate the date against a calendar that no longer applies.
  select * into v_rule from public.recurrences where id = p_id for update;
  if not found then
    raise exception 'recurrence % not found', p_id using errcode = 'no_data_found';
  end if;

  -- The patch, merged over the current row, is what the new schedule WILL be.
  v_next := jsonb_populate_record(v_rule, p_patch);

  if v_rule.status = 'paused' then
    -- A PAUSED RULE HAS NO NEXT OCCURRENCE to choose between: both candidates
    -- would fall inside the pause, and offering them as "the first one" would be
    -- a promise the calendar is not going to keep. The corrected schedule simply
    -- starts ruling now and waits — what the user is told is that it will be used
    -- when they resume.
    if p_schedule_effective_from is not null then
      raise exception 'a paused rule takes no chosen effective date: its schedule rules from today and waits for the rule to resume'
        using errcode = 'check_violation';
    end if;
    v_effective := greatest(v_today, v_next.start_date);
  else
    if p_schedule_effective_from is null then
      raise exception 'moving the anchor of an active rule needs the effective date the user chose'
        using errcode = 'check_violation';
    end if;

    -- How much of the cap is left. A rule that already spent it has no next
    -- occurrence, so it has nothing to offer and nothing to validate against.
    --
    -- By POSITIONS of the calendar, not by rows: a seeded rule's first
    -- occurrence has no row, and neither has a position the calendar produced
    -- while nothing was generating. Counting rows here said a spent rule still
    -- had cuotas left and accepted a reference date that will never fire.
    v_remaining := case
      when v_next.max_occurrences is null then null
      else v_next.max_occurrences - public.recurrence_positions_spent(p_id, v_today)
    end;

    select exists (
      select 1 from public.recurrence_candidate_effective_dates(
        v_next.start_date, v_next.interval_count, v_next.interval_unit, v_today,
        v_next.end_date, v_remaining
      ) c where c.effective_from = p_schedule_effective_from
    ) into v_ok;

    if not v_ok then
      raise exception 'the effective date % is not one of the next occurrences of that schedule', p_schedule_effective_from
        using errcode = 'check_violation';
    end if;
    v_effective := p_schedule_effective_from;
  end if;

  perform set_config('grana.schedule_effective_from', v_effective::text, true);

  update public.recurrences r
     set (amount, frequency, interval_count, interval_unit, start_date, end_date,
          description, category_id, subcategory_id, account_id,
          transfer_destination_account_id, max_occurrences)
       = (v_next.amount, v_next.frequency, v_next.interval_count, v_next.interval_unit,
          v_next.start_date, v_next.end_date, v_next.description, v_next.category_id,
          v_next.subcategory_id, v_next.account_id, v_next.transfer_destination_account_id,
          v_next.max_occurrences)
   where r.id = p_id;

  if not found then
    raise exception 'recurrence % not found', p_id using errcode = 'no_data_found';
  end if;
end $$;

--
-- Name: write_reserve(numeric, text, date, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.write_reserve(p_amount numeric, p_currency text, p_date date, p_purpose_id uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  v_user     uuid := public.current_user_id();
  v_reserve  uuid;
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = 'insufficient_privilege';
  end if;

  if p_amount = 0 then
    raise exception 'amount_zero' using errcode = 'check_violation';
  end if;

  -- El propósito tiene que ser del usuario, y el `user_id` va EXPLÍCITO aunque
  -- RLS ya acote la lectura. En el resto del repo repetir el criterio de RLS es
  -- duplicación; acá no: esto no es un filtro de listado, es la decisión de
  -- seguridad de la función, y hacerla depender de qué rol la ejecute la vuelve
  -- silenciosamente permisiva para cualquier caller privilegiado. La FK sola
  -- tampoco mira dueños.
  if p_purpose_id is not null
     and not exists (
       select 1 from public.savings_purpose
       where id = p_purpose_id and user_id = v_user
     ) then
    raise exception 'purpose_not_found' using errcode = 'foreign_key_violation';
  end if;

  if p_amount > 0 then
    insert into public.availability_reserve (user_id, currency_code, amount, date)
    values (v_user, p_currency, p_amount, p_date)
    returning id into v_reserve;

    if p_purpose_id is not null then
      insert into public.savings_purpose_allocation
        (user_id, purpose_id, currency_code, amount, date)
      values (v_user, p_purpose_id, p_currency, p_amount, p_date);
    end if;
  else
    if p_purpose_id is not null then
      insert into public.savings_purpose_allocation
        (user_id, purpose_id, currency_code, amount, date)
      values (v_user, p_purpose_id, p_currency, p_amount, p_date);
    end if;

    insert into public.availability_reserve (user_id, currency_code, amount, date)
    values (v_user, p_currency, p_amount, p_date)
    returning id into v_reserve;
  end if;

  return v_reserve;
end;
$$;

--
-- Name: FUNCTION write_reserve(p_amount numeric, p_currency text, p_date date, p_purpose_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.write_reserve(p_amount numeric, p_currency text, p_date date, p_purpose_id uuid) IS 'Guardar (+) o volver a usar (−), con su reparto opcional, en una sola transacción. El orden de las dos escrituras no es simétrico: guardar sube el techo antes de repartir, volver a usar baja el reparto antes que el techo.';

--
-- Name: account_currencies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_currencies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    account_id uuid NOT NULL,
    currency_code text NOT NULL,
    initial_balance numeric(18,2) DEFAULT 0 NOT NULL,
    initial_balance_date date DEFAULT CURRENT_DATE NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_account_currencies_supported CHECK ((currency_code = ANY (ARRAY['ARS'::text, 'USD'::text])))
);

--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    type public.account_type NOT NULL,
    institution_id uuid,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    credit_limit numeric(18,2),
    network_id uuid,
    other_network_name text,
    color_key text,
    icon_key text,
    stamp_tax_rate numeric,
    usd_stamp_tax_rate numeric,
    income_tax_perception_rate numeric,
    digital_services_vat_rate numeric,
    gross_income_perception_rate numeric,
    CONSTRAINT chk_bank_has_institution CHECK (((type <> 'bank'::public.account_type) OR (institution_id IS NOT NULL))),
    CONSTRAINT chk_cash_no_institution CHECK (((type <> 'cash'::public.account_type) OR (institution_id IS NULL))),
    CONSTRAINT chk_credit_columns_only_for_credit CHECK ((((type)::text = 'credit'::text) OR ((credit_limit IS NULL) AND (network_id IS NULL) AND (other_network_name IS NULL) AND (stamp_tax_rate IS NULL) AND (usd_stamp_tax_rate IS NULL) AND (income_tax_perception_rate IS NULL) AND (digital_services_vat_rate IS NULL) AND (gross_income_perception_rate IS NULL)))),
    CONSTRAINT chk_credit_limit_positive CHECK (((credit_limit IS NULL) OR (credit_limit > (0)::numeric))),
    CONSTRAINT chk_digital_services_vat_rate_range CHECK (((digital_services_vat_rate IS NULL) OR ((digital_services_vat_rate > (0)::numeric) AND (digital_services_vat_rate < (1)::numeric)))),
    CONSTRAINT chk_gross_income_perception_rate_range CHECK (((gross_income_perception_rate IS NULL) OR ((gross_income_perception_rate > (0)::numeric) AND (gross_income_perception_rate < (1)::numeric)))),
    CONSTRAINT chk_income_tax_perception_rate_range CHECK (((income_tax_perception_rate IS NULL) OR ((income_tax_perception_rate > (0)::numeric) AND (income_tax_perception_rate < (1)::numeric)))),
    CONSTRAINT chk_network_xor CHECK ((((type)::text <> 'credit'::text) OR (((network_id IS NULL) AND (other_network_name IS NOT NULL)) OR ((network_id IS NOT NULL) AND (other_network_name IS NULL))))),
    CONSTRAINT chk_stamp_tax_rate_range CHECK (((stamp_tax_rate IS NULL) OR ((stamp_tax_rate > (0)::numeric) AND (stamp_tax_rate < (1)::numeric)))),
    CONSTRAINT chk_usd_stamp_tax_rate_range CHECK (((usd_stamp_tax_rate IS NULL) OR ((usd_stamp_tax_rate > (0)::numeric) AND (usd_stamp_tax_rate < (1)::numeric))))
);

--
-- Name: availability_reserve; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.availability_reserve (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    currency_code text NOT NULL,
    amount numeric(18,2) NOT NULL,
    date date NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_availability_reserve_amount_nonzero CHECK ((amount <> (0)::numeric))
);

--
-- Name: TABLE availability_reserve; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.availability_reserve IS 'Reserva de disponibilidad: "de la plata que podría gastar, decidí no tocar este monto". NO es un movimiento — no toca ningún saldo de cuenta y no aparece en Movimientos. Monto con signo: guardar positivo, liberar negativo. El total se deriva, nunca se persiste.';

--
-- Name: COLUMN availability_reserve.amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.availability_reserve.amount IS 'Con signo: positivo = guardar, negativo = liberar. El stock de una moneda es la suma de sus filas.';

--
-- Name: COLUMN availability_reserve.date; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.availability_reserve.date IS 'Fecha contable de la decisión. Sujeta al mismo corte temporal que el resto: una reserva futura existe pero no descuenta el disponible hasta que su fecha llegue.';

--
-- Name: card_networks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.card_networks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    brand_color text,
    display_order integer DEFAULT 99 NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);

--
-- Name: card_periods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.card_periods (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    account_id uuid NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    due_date date NOT NULL,
    is_estimated boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_period_dates CHECK (((start_date < end_date) AND (end_date < due_date)))
);

--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    name text NOT NULL,
    canonical_name text NOT NULL,
    icon text,
    color text,
    type text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    household_id uuid,
    CONSTRAINT categories_type_check CHECK ((type = ANY (ARRAY['income'::text, 'expense'::text, 'both'::text]))),
    CONSTRAINT chk_categories_household_has_owner CHECK (((household_id IS NULL) OR (user_id IS NOT NULL)))
);

--
-- Name: COLUMN categories.household_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.categories.household_id IS 'Hogar dueño de la categoría. NULL = del sistema (user_id nulo) o propia (user_id presente). Con valor, la ven, usan y editan todos los miembros del hogar; user_id sigue diciendo quién la creó.';

--
-- Name: currencies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.currencies (
    code text NOT NULL,
    name text NOT NULL,
    symbol text NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);

--
-- Name: household; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.household (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    default_split jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_household_name_len CHECK (((char_length(name) >= 1) AND (char_length(name) <= 50)))
);

--
-- Name: household_invite; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.household_invite (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    household_id uuid NOT NULL,
    code text NOT NULL,
    invited_by uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_by uuid,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: household_member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.household_member (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    household_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: institutions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.institutions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    brand_color text,
    icon_type text,
    country text DEFAULT 'AR'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    user_id uuid
);

--
-- Name: COLUMN institutions.user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.institutions.user_id IS 'Owner of a user-created custom institution. NULL for the curated catalog (immutable). Non-NULL rows are visible only to their owner via RLS.';

--
-- Name: period_payment_charges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.period_payment_charges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    period_id uuid NOT NULL,
    payment_group_id uuid NOT NULL,
    transaction_id uuid NOT NULL,
    kind text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_period_payment_charge_kind CHECK ((kind = ANY (ARRAY['stamp_ars'::text, 'stamp_usd'::text, 'perception_income_tax'::text, 'vat_digital_services'::text, 'perception_gross_income'::text])))
);

--
-- Name: period_payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.period_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    period_id uuid NOT NULL,
    transaction_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    stamp_tax_transaction_id uuid,
    stamp_tax_link_known boolean DEFAULT true NOT NULL,
    payment_group_id uuid DEFAULT gen_random_uuid() NOT NULL,
    settles_currency text,
    settles_amount numeric(18,2),
    fx_rate_to_ars numeric(18,6),
    settlement_known boolean DEFAULT true NOT NULL,
    CONSTRAINT chk_period_payment_fx_positive CHECK (((fx_rate_to_ars IS NULL) OR (fx_rate_to_ars > (0)::numeric))),
    CONSTRAINT chk_period_payment_settlement CHECK (((settlement_known AND (settles_currency IS NOT NULL) AND (settles_amount IS NOT NULL) AND (settles_amount > (0)::numeric)) OR ((NOT settlement_known) AND (settles_currency IS NULL) AND (settles_amount IS NULL) AND (fx_rate_to_ars IS NULL)))),
    CONSTRAINT chk_period_payment_settles_currency CHECK (((settles_currency IS NULL) OR (settles_currency = ANY (ARRAY['ARS'::text, 'USD'::text]))))
);

--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    financial_timezone text DEFAULT 'America/Argentina/Buenos_Aires'::text NOT NULL,
    onboarding_completed_at timestamp with time zone
);

--
-- Name: COLUMN profiles.financial_timezone; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.profiles.financial_timezone IS 'IANA timezone used to compute accounting "today" (e.g. getTodayAR). Default Buenos Aires.';

--
-- Name: COLUMN profiles.onboarding_completed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.profiles.onboarding_completed_at IS 'Set by /onboarding/done. NULL means the user has not finished the wizard yet — the middleware redirects to /onboarding/welcome.';

--
-- Name: recurrence_instances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurrence_instances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recurrence_id uuid NOT NULL,
    user_id uuid NOT NULL,
    scheduled_date date NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    amount numeric(18,2) NOT NULL,
    account_id uuid NOT NULL,
    transfer_destination_account_id uuid,
    currency_code text NOT NULL,
    category_id uuid,
    subcategory_id uuid,
    description text,
    confirmed_transaction_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    household_id uuid,
    split jsonb,
    due_date date,
    due_date_is_unknown boolean DEFAULT false NOT NULL,
    resolution_kind text,
    linked_conversion boolean DEFAULT false NOT NULL,
    CONSTRAINT chk_recurrence_instances_amount_positive CHECK ((amount > (0)::numeric)),
    CONSTRAINT chk_recurrence_instances_due_date_unknown CHECK (((due_date IS NULL) = due_date_is_unknown)),
    CONSTRAINT chk_recurrence_instances_linked_conversion CHECK (((linked_conversion = false) OR (resolution_kind = 'linked'::text))),
    CONSTRAINT chk_recurrence_instances_pending_unresolved CHECK ((((status = 'pending'::text) AND (resolved_at IS NULL) AND (confirmed_transaction_id IS NULL)) OR ((status = 'skipped'::text) AND (resolved_at IS NOT NULL) AND (confirmed_transaction_id IS NULL)) OR ((status = 'confirmed'::text) AND (resolved_at IS NOT NULL) AND (confirmed_transaction_id IS NOT NULL)))),
    CONSTRAINT chk_recurrence_instances_resolution_kind CHECK ((((status = 'confirmed'::text) AND (resolution_kind = ANY (ARRAY['created'::text, 'linked'::text]))) OR ((status = ANY (ARRAY['pending'::text, 'skipped'::text])) AND (resolution_kind IS NULL)))),
    CONSTRAINT chk_recurrence_instances_shared_has_split CHECK ((((household_id IS NULL) AND (split IS NULL)) OR ((household_id IS NOT NULL) AND (split IS NOT NULL)))),
    CONSTRAINT chk_recurrence_instances_status CHECK ((status = ANY (ARRAY['pending'::text, 'skipped'::text, 'confirmed'::text]))),
    CONSTRAINT chk_recurrence_instances_transfer_different_accounts CHECK (((transfer_destination_account_id IS NULL) OR (account_id <> transfer_destination_account_id))),
    CONSTRAINT chk_recurrence_instances_unresolved_has_due_date CHECK (((status = 'confirmed'::text) OR (due_date IS NOT NULL)))
);

--
-- Name: recurrence_pauses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurrence_pauses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recurrence_id uuid NOT NULL,
    user_id uuid NOT NULL,
    paused_from date NOT NULL,
    resumed_at date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_recurrence_pauses_order CHECK (((resumed_at IS NULL) OR (resumed_at >= paused_from)))
);

--
-- Name: recurrence_schedule_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurrence_schedule_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recurrence_id uuid NOT NULL,
    user_id uuid NOT NULL,
    effective_from date NOT NULL,
    interval_count integer NOT NULL,
    interval_unit text NOT NULL,
    anchor_date date NOT NULL,
    is_assumed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    effective_until date,
    CONSTRAINT chk_schedule_versions_effective_range CHECK (((effective_until IS NULL) OR (effective_until >= effective_from))),
    CONSTRAINT chk_schedule_versions_interval_count_positive CHECK ((interval_count > 0)),
    CONSTRAINT chk_schedule_versions_interval_unit CHECK ((interval_unit = ANY (ARRAY['day'::text, 'week'::text, 'month'::text, 'year'::text])))
);

--
-- Name: COLUMN recurrence_schedule_versions.effective_until; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recurrence_schedule_versions.effective_until IS 'Last day (inclusive) this version may produce. NULL = until the next version starts.';

--
-- Name: recurrence_suggestion_dismissals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurrence_suggestion_dismissals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    fingerprint text NOT NULL,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: recurrences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurrences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    movement_type text NOT NULL,
    account_id uuid NOT NULL,
    transfer_destination_account_id uuid,
    currency_code text NOT NULL,
    amount numeric(18,2) NOT NULL,
    category_id uuid,
    subcategory_id uuid,
    description text,
    frequency text NOT NULL,
    start_date date NOT NULL,
    end_date date,
    last_generated_date date,
    status text DEFAULT 'active'::text NOT NULL,
    created_from_transaction_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    interval_count integer DEFAULT 1 NOT NULL,
    interval_unit text DEFAULT 'month'::text NOT NULL,
    max_occurrences integer,
    household_id uuid,
    default_split jsonb,
    reconstruct_from date DEFAULT 'infinity'::date NOT NULL,
    schedule_effective_from date DEFAULT '9999-12-31'::date NOT NULL,
    schedule_positions_before integer DEFAULT 0 NOT NULL,
    seed_occurrence_date date,
    CONSTRAINT chk_recurrences_amount_positive CHECK ((amount > (0)::numeric)),
    CONSTRAINT chk_recurrences_category_for_income_expense CHECK (((movement_type = 'transfer'::text) OR (category_id IS NOT NULL))),
    CONSTRAINT chk_recurrences_end_after_start CHECK (((end_date IS NULL) OR (end_date >= start_date))),
    CONSTRAINT chk_recurrences_frequency CHECK ((frequency = ANY (ARRAY['weekly'::text, 'biweekly'::text, 'monthly'::text, 'annual'::text, 'custom'::text]))),
    CONSTRAINT chk_recurrences_frequency_matches_interval CHECK (((frequency = 'custom'::text) OR ((frequency = 'weekly'::text) AND (interval_count = 1) AND (interval_unit = 'week'::text)) OR ((frequency = 'biweekly'::text) AND (interval_count = 2) AND (interval_unit = 'week'::text)) OR ((frequency = 'monthly'::text) AND (interval_count = 1) AND (interval_unit = 'month'::text)) OR ((frequency = 'annual'::text) AND (interval_count = 1) AND (interval_unit = 'year'::text)))),
    CONSTRAINT chk_recurrences_interval_count_positive CHECK ((interval_count >= 1)),
    CONSTRAINT chk_recurrences_interval_unit CHECK ((interval_unit = ANY (ARRAY['day'::text, 'week'::text, 'month'::text, 'year'::text]))),
    CONSTRAINT chk_recurrences_max_occurrences_positive CHECK (((max_occurrences IS NULL) OR (max_occurrences >= 1))),
    CONSTRAINT chk_recurrences_movement_type CHECK ((movement_type = ANY (ARRAY['income'::text, 'expense'::text, 'transfer'::text]))),
    CONSTRAINT chk_recurrences_seed_pair CHECK (((created_from_transaction_id IS NULL) OR (seed_occurrence_date IS NOT NULL))),
    CONSTRAINT chk_recurrences_shared_expense_only CHECK (((household_id IS NULL) OR (movement_type = 'expense'::text))),
    CONSTRAINT chk_recurrences_shared_has_split CHECK ((((household_id IS NULL) AND (default_split IS NULL)) OR ((household_id IS NOT NULL) AND (default_split IS NOT NULL)))),
    CONSTRAINT chk_recurrences_status CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'deleted'::text]))),
    CONSTRAINT chk_recurrences_transfer_destination CHECK ((((movement_type = 'transfer'::text) AND (transfer_destination_account_id IS NOT NULL)) OR ((movement_type <> 'transfer'::text) AND (transfer_destination_account_id IS NULL)))),
    CONSTRAINT chk_recurrences_transfer_different_accounts CHECK (((movement_type <> 'transfer'::text) OR (account_id <> transfer_destination_account_id)))
);

--
-- Name: COLUMN recurrences.schedule_effective_from; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recurrences.schedule_effective_from IS 'Since when the current schedule rules. Maintained by recurrence_sync_schedule_and_pauses.';

--
-- Name: COLUMN recurrences.schedule_positions_before; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recurrences.schedule_positions_before IS 'Calendar positions spent before schedule_effective_from. Lets a reader without versions apply max_occurrences.';

--
-- Name: COLUMN recurrences.seed_occurrence_date; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recurrences.seed_occurrence_date IS 'Occurrence covered by the seed movement. Immutable: the anchor may be corrected, this may not.';

--
-- Name: savings_purpose; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.savings_purpose (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    icon text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_savings_purpose_name_not_blank CHECK ((btrim(name) <> ''::text))
);

--
-- Name: TABLE savings_purpose; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.savings_purpose IS 'Para qué se guardó: nombre e ícono, propiedad del usuario. NO es una meta — sin objetivo, fecha ni progreso (eso es fase 4). No participa de ningún número del dashboard.';

--
-- Name: savings_purpose_allocation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.savings_purpose_allocation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    purpose_id uuid NOT NULL,
    currency_code text NOT NULL,
    amount numeric(18,2) NOT NULL,
    date date NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_purpose_allocation_amount_nonzero CHECK ((amount <> (0)::numeric))
);

--
-- Name: TABLE savings_purpose_allocation; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.savings_purpose_allocation IS 'Cuánto del guardado actual está apartado para cada propósito, por moneda. Monto con signo (apartar +, soltar −); el reparto de un propósito se deriva de la suma de sus filas. NO afecta el disponible ni el total guardado: es un corte de lo que ya está guardado, no un acto sobre la plata.';

--
-- Name: shared_expense_split; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shared_expense_split (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    transaction_id uuid NOT NULL,
    household_id uuid NOT NULL,
    user_id uuid NOT NULL,
    percentage smallint NOT NULL,
    amount_assigned numeric(18,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_split_amount_non_negative CHECK ((amount_assigned >= (0)::numeric)),
    CONSTRAINT chk_split_percentage CHECK (((percentage >= 0) AND (percentage <= 100)))
);

--
-- Name: subcategories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subcategories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id uuid NOT NULL,
    user_id uuid,
    name text NOT NULL,
    canonical_name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    household_id uuid,
    CONSTRAINT chk_subcategories_household_has_owner CHECK (((household_id IS NULL) OR (user_id IS NOT NULL)))
);

--
-- Name: COLUMN subcategories.household_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.subcategories.household_id IS 'Hogar dueño de la subcategoría. Heredado de la categoría padre cuando esta es del hogar; puede ser del hogar bajo una categoría del sistema.';

--
-- Name: user_guidance_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_guidance_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    guidance_id text NOT NULL,
    seen_at timestamp with time zone,
    dismissed_at timestamp with time zone,
    completed_at timestamp with time zone,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

--
-- Name: TABLE user_guidance_events; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.user_guidance_events IS 'Persistencia de hints contextuales. Sincroniza entre web/mobile.';

--
-- Name: COLUMN user_guidance_events.guidance_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.user_guidance_events.guidance_id IS 'ID del hint (ej: first_movement.type, accounts.discovery)';

--
-- Name: COLUMN user_guidance_events.seen_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.user_guidance_events.seen_at IS 'Cuándo se renderizó/vio el hint';

--
-- Name: COLUMN user_guidance_events.dismissed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.user_guidance_events.dismissed_at IS 'Cuándo el user lo cerró/dismissió';

--
-- Name: COLUMN user_guidance_events.completed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.user_guidance_events.completed_at IS 'Cuándo se completó la acción objetivo';

--
-- Name: account_currencies account_currencies_account_id_currency_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_currencies
    ADD CONSTRAINT account_currencies_account_id_currency_code_key UNIQUE (account_id, currency_code);

--
-- Name: account_currencies account_currencies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_currencies
    ADD CONSTRAINT account_currencies_pkey PRIMARY KEY (id);

--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);

--
-- Name: availability_reserve availability_reserve_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_reserve
    ADD CONSTRAINT availability_reserve_pkey PRIMARY KEY (id);

--
-- Name: card_networks card_networks_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_networks
    ADD CONSTRAINT card_networks_name_key UNIQUE (name);

--
-- Name: card_networks card_networks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_networks
    ADD CONSTRAINT card_networks_pkey PRIMARY KEY (id);

--
-- Name: card_networks card_networks_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_networks
    ADD CONSTRAINT card_networks_slug_key UNIQUE (slug);

--
-- Name: card_periods card_periods_account_id_start_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_periods
    ADD CONSTRAINT card_periods_account_id_start_date_key UNIQUE (account_id, start_date);

--
-- Name: card_periods card_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_periods
    ADD CONSTRAINT card_periods_pkey PRIMARY KEY (id);

--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

--
-- Name: currencies currencies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.currencies
    ADD CONSTRAINT currencies_pkey PRIMARY KEY (code);

--
-- Name: household_invite household_invite_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_invite
    ADD CONSTRAINT household_invite_code_key UNIQUE (code);

--
-- Name: household_invite household_invite_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_invite
    ADD CONSTRAINT household_invite_pkey PRIMARY KEY (id);

--
-- Name: household_member household_member_household_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_member
    ADD CONSTRAINT household_member_household_id_user_id_key UNIQUE (household_id, user_id);

--
-- Name: household_member household_member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_member
    ADD CONSTRAINT household_member_pkey PRIMARY KEY (id);

--
-- Name: household household_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household
    ADD CONSTRAINT household_pkey PRIMARY KEY (id);

--
-- Name: institutions institutions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.institutions
    ADD CONSTRAINT institutions_pkey PRIMARY KEY (id);

--
-- Name: period_payment_charges period_payment_charges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payment_charges
    ADD CONSTRAINT period_payment_charges_pkey PRIMARY KEY (id);

--
-- Name: period_payment_charges period_payment_charges_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payment_charges
    ADD CONSTRAINT period_payment_charges_transaction_id_key UNIQUE (transaction_id);

--
-- Name: period_payments period_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payments
    ADD CONSTRAINT period_payments_pkey PRIMARY KEY (id);

--
-- Name: profiles profiles_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_email_key UNIQUE (email);

--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

--
-- Name: recurrence_instances recurrence_instances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_pkey PRIMARY KEY (id);

--
-- Name: recurrence_pauses recurrence_pauses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_pauses
    ADD CONSTRAINT recurrence_pauses_pkey PRIMARY KEY (id);

--
-- Name: recurrence_schedule_versions recurrence_schedule_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_schedule_versions
    ADD CONSTRAINT recurrence_schedule_versions_pkey PRIMARY KEY (id);

--
-- Name: recurrence_suggestion_dismissals recurrence_suggestion_dismissals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_suggestion_dismissals
    ADD CONSTRAINT recurrence_suggestion_dismissals_pkey PRIMARY KEY (id);

--
-- Name: recurrence_suggestion_dismissals recurrence_suggestion_dismissals_user_id_fingerprint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_suggestion_dismissals
    ADD CONSTRAINT recurrence_suggestion_dismissals_user_id_fingerprint_key UNIQUE (user_id, fingerprint);

--
-- Name: recurrences recurrences_id_user_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_id_user_unique UNIQUE (id, user_id);

--
-- Name: recurrences recurrences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_pkey PRIMARY KEY (id);

--
-- Name: savings_purpose_allocation savings_purpose_allocation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.savings_purpose_allocation
    ADD CONSTRAINT savings_purpose_allocation_pkey PRIMARY KEY (id);

--
-- Name: savings_purpose savings_purpose_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.savings_purpose
    ADD CONSTRAINT savings_purpose_pkey PRIMARY KEY (id);

--
-- Name: settlement settlement_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_pkey PRIMARY KEY (id);

--
-- Name: shared_expense_split shared_expense_split_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shared_expense_split
    ADD CONSTRAINT shared_expense_split_pkey PRIMARY KEY (id);

--
-- Name: shared_expense_split shared_expense_split_transaction_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shared_expense_split
    ADD CONSTRAINT shared_expense_split_transaction_id_user_id_key UNIQUE (transaction_id, user_id);

--
-- Name: subcategories subcategories_category_id_canonical_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_category_id_canonical_name_key UNIQUE (category_id, canonical_name);

--
-- Name: subcategories subcategories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_pkey PRIMARY KEY (id);

--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);

--
-- Name: period_payment_charges uq_period_payment_charge_kind; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payment_charges
    ADD CONSTRAINT uq_period_payment_charge_kind UNIQUE (period_id, payment_group_id, kind);

--
-- Name: user_guidance_events user_guidance_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_guidance_events
    ADD CONSTRAINT user_guidance_events_pkey PRIMARY KEY (id);

--
-- Name: user_guidance_events user_guidance_events_user_id_guidance_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_guidance_events
    ADD CONSTRAINT user_guidance_events_user_id_guidance_id_key UNIQUE (user_id, guidance_id);

--
-- Name: categories_household_canonical_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX categories_household_canonical_name_unique ON public.categories USING btree (household_id, canonical_name) WHERE (household_id IS NOT NULL);

--
-- Name: categories_system_canonical_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX categories_system_canonical_name_unique ON public.categories USING btree (canonical_name) WHERE (user_id IS NULL);

--
-- Name: categories_user_canonical_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX categories_user_canonical_name_unique ON public.categories USING btree (user_id, canonical_name) WHERE ((user_id IS NOT NULL) AND (household_id IS NULL));

--
-- Name: idx_account_currencies_account; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_account_currencies_account ON public.account_currencies USING btree (account_id);

--
-- Name: idx_accounts_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_user ON public.accounts USING btree (user_id);

--
-- Name: idx_availability_reserve_user_currency_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_availability_reserve_user_currency_date ON public.availability_reserve USING btree (user_id, currency_code, date);

--
-- Name: idx_card_periods_account_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_card_periods_account_start ON public.card_periods USING btree (account_id, start_date);

--
-- Name: idx_categories_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_household ON public.categories USING btree (household_id) WHERE (household_id IS NOT NULL);

--
-- Name: idx_household_invite_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_household_invite_code ON public.household_invite USING btree (code);

--
-- Name: idx_household_member_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_household_member_household ON public.household_member USING btree (household_id);

--
-- Name: idx_household_member_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_household_member_user ON public.household_member USING btree (user_id);

--
-- Name: idx_period_payment_charges_group; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_period_payment_charges_group ON public.period_payment_charges USING btree (period_id, payment_group_id);

--
-- Name: idx_period_payments_period_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_period_payments_period_created ON public.period_payments USING btree (period_id, created_at, id);

--
-- Name: idx_period_payments_period_group; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_period_payments_period_group ON public.period_payments USING btree (period_id, payment_group_id);

--
-- Name: idx_period_payments_stamp_tax; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_period_payments_stamp_tax ON public.period_payments USING btree (stamp_tax_transaction_id) WHERE (stamp_tax_transaction_id IS NOT NULL);

--
-- Name: idx_period_payments_transaction; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_period_payments_transaction ON public.period_payments USING btree (transaction_id);

--
-- Name: idx_purpose_allocation_purpose; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purpose_allocation_purpose ON public.savings_purpose_allocation USING btree (purpose_id);

--
-- Name: idx_purpose_allocation_user_currency; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purpose_allocation_user_currency ON public.savings_purpose_allocation USING btree (user_id, currency_code, date);

--
-- Name: idx_recurrence_instances_recurrence; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrence_instances_recurrence ON public.recurrence_instances USING btree (recurrence_id, scheduled_date);

--
-- Name: idx_recurrence_instances_user_status_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrence_instances_user_status_date ON public.recurrence_instances USING btree (user_id, status, scheduled_date);

--
-- Name: idx_recurrence_pauses_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrence_pauses_lookup ON public.recurrence_pauses USING btree (recurrence_id, paused_from);

--
-- Name: idx_recurrence_schedule_versions_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrence_schedule_versions_lookup ON public.recurrence_schedule_versions USING btree (recurrence_id, effective_from DESC);

--
-- Name: idx_recurrences_account; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrences_account ON public.recurrences USING btree (account_id);

--
-- Name: idx_recurrences_created_from_transaction; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrences_created_from_transaction ON public.recurrences USING btree (created_from_transaction_id) WHERE (created_from_transaction_id IS NOT NULL);

--
-- Name: idx_recurrences_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrences_household ON public.recurrences USING btree (household_id) WHERE (household_id IS NOT NULL);

--
-- Name: idx_recurrences_user_next; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrences_user_next ON public.recurrences USING btree (user_id, status, last_generated_date, start_date);

--
-- Name: idx_recurrences_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recurrences_user_status ON public.recurrences USING btree (user_id, status);

--
-- Name: idx_settlement_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_settlement_household ON public.settlement USING btree (household_id);

--
-- Name: idx_settlement_receiver_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_settlement_receiver_pending ON public.settlement USING btree (receiver_id) WHERE (status = 'pending_receipt'::text);

--
-- Name: idx_shared_split_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shared_split_household ON public.shared_expense_split USING btree (household_id);

--
-- Name: idx_shared_split_transaction; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shared_split_transaction ON public.shared_expense_split USING btree (transaction_id);

--
-- Name: idx_subcategories_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subcategories_household ON public.subcategories USING btree (household_id) WHERE (household_id IS NOT NULL);

--
-- Name: idx_transactions_account_currency; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_account_currency ON public.transactions USING btree (account_id, currency_code);

--
-- Name: idx_transactions_account_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_account_date ON public.transactions USING btree (account_id, date DESC, created_at DESC);

--
-- Name: idx_transactions_card_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_card_period ON public.transactions USING btree (card_period_id) WHERE (card_period_id IS NOT NULL);

--
-- Name: idx_transactions_destination; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_destination ON public.transactions USING btree (transfer_destination_account_id) WHERE (transfer_destination_account_id IS NOT NULL);

--
-- Name: idx_transactions_household; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_household ON public.transactions USING btree (household_id) WHERE (is_shared = true);

--
-- Name: idx_transactions_linked; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_linked ON public.transactions USING btree (linked_transaction_id) WHERE (linked_transaction_id IS NOT NULL);

--
-- Name: idx_transactions_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_parent ON public.transactions USING btree (parent_id) WHERE (parent_id IS NOT NULL);

--
-- Name: idx_transactions_user_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_user_date ON public.transactions USING btree (user_id, date DESC);

--
-- Name: idx_user_guidance_events_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_guidance_events_user_id ON public.user_guidance_events USING btree (user_id);

--
-- Name: institutions_name_user_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX institutions_name_user_unique ON public.institutions USING btree (name, user_id) WHERE (user_id IS NOT NULL);

--
-- Name: institutions_slug_catalog_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX institutions_slug_catalog_unique ON public.institutions USING btree (slug) WHERE (user_id IS NULL);

--
-- Name: institutions_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX institutions_user_id_idx ON public.institutions USING btree (user_id) WHERE (user_id IS NOT NULL);

--
-- Name: recurrence_instances_confirmed_transaction_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX recurrence_instances_confirmed_transaction_unique ON public.recurrence_instances USING btree (confirmed_transaction_id) WHERE (confirmed_transaction_id IS NOT NULL);

--
-- Name: recurrence_instances_one_per_rule_due_date; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX recurrence_instances_one_per_rule_due_date ON public.recurrence_instances USING btree (recurrence_id, due_date) WHERE (due_date IS NOT NULL);

--
-- Name: recurrence_pauses_one_open_per_rule; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX recurrence_pauses_one_open_per_rule ON public.recurrence_pauses USING btree (recurrence_id) WHERE (resumed_at IS NULL);

--
-- Name: recurrence_schedule_versions_one_per_date; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX recurrence_schedule_versions_one_per_date ON public.recurrence_schedule_versions USING btree (recurrence_id, effective_from);

--
-- Name: uq_savings_purpose_user_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_savings_purpose_user_name ON public.savings_purpose USING btree (user_id, lower(btrim(name)));

--
-- Name: transactions trg_block_shared_delete_with_settlement; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_block_shared_delete_with_settlement BEFORE DELETE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.trg_fn_block_shared_delete_with_settlement();

--
-- Name: transactions trg_block_unshare_with_settlement; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_block_unshare_with_settlement BEFORE UPDATE ON public.transactions FOR EACH ROW WHEN (((old.is_shared IS TRUE) AND (new.is_shared IS FALSE))) EXECUTE FUNCTION public.trg_fn_block_unshare_with_settlement();

--
-- Name: categories trg_category_household_cascades; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_category_household_cascades AFTER UPDATE OF household_id ON public.categories FOR EACH ROW EXECUTE FUNCTION public.trg_fn_category_household_cascades();

--
-- Name: account_currencies trg_credit_initial_balance; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_credit_initial_balance BEFORE INSERT OR UPDATE ON public.account_currencies FOR EACH ROW EXECUTE FUNCTION public.trg_fn_credit_initial_balance();

--
-- Name: transactions trg_credit_transaction_invariants; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_credit_transaction_invariants BEFORE INSERT OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.trg_fn_credit_transaction_invariants();

--
-- Name: household_member trg_household_member_max_two; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_household_member_max_two BEFORE INSERT ON public.household_member FOR EACH ROW EXECUTE FUNCTION public.trg_fn_household_member_max_two();

--
-- Name: institutions trg_institution_custom_defaults; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_institution_custom_defaults BEFORE INSERT OR UPDATE ON public.institutions FOR EACH ROW EXECUTE FUNCTION public.fn_institution_custom_defaults();

--
-- Name: transactions trg_no_splits_when_unshared; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER trg_no_splits_when_unshared AFTER UPDATE ON public.transactions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (((old.is_shared IS TRUE) AND (new.is_shared IS FALSE))) EXECUTE FUNCTION public.trg_fn_no_splits_when_unshared();

--
-- Name: recurrence_instances trg_occurrence_back_to_review; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_occurrence_back_to_review BEFORE UPDATE OF status ON public.recurrence_instances FOR EACH ROW WHEN (((old.status = 'confirmed'::text) AND (new.status = 'pending'::text))) EXECUTE FUNCTION public.trg_fn_occurrence_back_to_review();

--
-- Name: household_member trg_one_active_household_per_user; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_one_active_household_per_user BEFORE INSERT ON public.household_member FOR EACH ROW EXECUTE FUNCTION public.trg_fn_one_active_household_per_user();

--
-- Name: period_payments trg_period_payment_amount_matches; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER trg_period_payment_amount_matches AFTER INSERT OR DELETE OR UPDATE ON public.period_payments DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.trg_fn_period_payment_amount_matches();

--
-- Name: period_payments trg_period_payment_row_invariants; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_period_payment_row_invariants BEFORE INSERT ON public.period_payments FOR EACH ROW EXECUTE FUNCTION public.trg_fn_period_payment_row_invariants();

--
-- Name: savings_purpose_allocation trg_purpose_allocation_fits; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_purpose_allocation_fits AFTER INSERT OR DELETE OR UPDATE ON public.savings_purpose_allocation FOR EACH ROW EXECUTE FUNCTION public.assert_purpose_allocation_fits();

--
-- Name: recurrence_instances trg_recurrence_instance_compat; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_recurrence_instance_compat BEFORE INSERT OR UPDATE ON public.recurrence_instances FOR EACH ROW EXECUTE FUNCTION public.recurrence_instance_compat();

--
-- Name: recurrences trg_recurrence_reconstruct_from_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_recurrence_reconstruct_from_guard BEFORE INSERT OR UPDATE ON public.recurrences FOR EACH ROW EXECUTE FUNCTION public.recurrence_reconstruct_from_guard();

--
-- Name: recurrences trg_recurrence_resolve_schedule_effective_from; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_recurrence_resolve_schedule_effective_from BEFORE INSERT OR UPDATE ON public.recurrences FOR EACH ROW EXECUTE FUNCTION public.recurrence_resolve_schedule_effective_from();

--
-- Name: recurrences trg_recurrence_sync_schedule_and_pauses; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_recurrence_sync_schedule_and_pauses AFTER INSERT OR UPDATE ON public.recurrences FOR EACH ROW EXECUTE FUNCTION public.recurrence_sync_schedule_and_pauses();

--
-- Name: transactions trg_reimbursement_invariants; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_reimbursement_invariants BEFORE INSERT OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.trg_fn_reimbursement_invariants();

--
-- Name: transactions trg_reopen_occurrence_on_delete; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_reopen_occurrence_on_delete BEFORE DELETE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.trg_fn_reopen_occurrence_on_delete();

--
-- Name: availability_reserve trg_reserve_keeps_allocation_valid; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_reserve_keeps_allocation_valid AFTER INSERT OR DELETE OR UPDATE ON public.availability_reserve FOR EACH ROW EXECUTE FUNCTION public.assert_purpose_allocation_fits();

--
-- Name: recurrences trg_shared_recurrence_promotes_classification; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_shared_recurrence_promotes_classification AFTER INSERT OR UPDATE OF household_id, category_id, subcategory_id ON public.recurrences FOR EACH ROW EXECUTE FUNCTION public.trg_fn_shared_recurrence_promotes_classification();

--
-- Name: transactions trg_shared_transaction_promotes_classification; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_shared_transaction_promotes_classification AFTER INSERT OR UPDATE OF is_shared, household_id, category_id, subcategory_id ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.trg_fn_shared_row_promotes_classification();

--
-- Name: shared_expense_split trg_split_owner_is_member; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_split_owner_is_member BEFORE INSERT OR UPDATE ON public.shared_expense_split FOR EACH ROW EXECUTE FUNCTION public.trg_fn_split_owner_is_member();

--
-- Name: shared_expense_split trg_splits_sum_total; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER trg_splits_sum_total AFTER INSERT OR DELETE OR UPDATE ON public.shared_expense_split DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.trg_fn_splits_sum_total();

--
-- Name: subcategories trg_subcategory_inherits_household; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_subcategory_inherits_household BEFORE INSERT OR UPDATE OF category_id, household_id ON public.subcategories FOR EACH ROW EXECUTE FUNCTION public.trg_fn_subcategory_inherits_household();

--
-- Name: account_currencies account_currencies_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_currencies
    ADD CONSTRAINT account_currencies_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

--
-- Name: account_currencies account_currencies_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_currencies
    ADD CONSTRAINT account_currencies_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: accounts accounts_institution_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES public.institutions(id) ON DELETE RESTRICT;

--
-- Name: accounts accounts_network_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_network_id_fkey FOREIGN KEY (network_id) REFERENCES public.card_networks(id) ON DELETE RESTRICT;

--
-- Name: accounts accounts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: availability_reserve availability_reserve_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_reserve
    ADD CONSTRAINT availability_reserve_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: availability_reserve availability_reserve_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_reserve
    ADD CONSTRAINT availability_reserve_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: card_periods card_periods_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_periods
    ADD CONSTRAINT card_periods_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

--
-- Name: categories categories_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE SET NULL;

--
-- Name: categories categories_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: household household_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household
    ADD CONSTRAINT household_created_by_fkey FOREIGN KEY (created_by) REFERENCES neon_auth."user"(id) ON DELETE RESTRICT;

--
-- Name: household_invite household_invite_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_invite
    ADD CONSTRAINT household_invite_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE CASCADE;

--
-- Name: household_invite household_invite_invited_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_invite
    ADD CONSTRAINT household_invite_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: household_invite household_invite_used_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_invite
    ADD CONSTRAINT household_invite_used_by_fkey FOREIGN KEY (used_by) REFERENCES neon_auth."user"(id) ON DELETE SET NULL;

--
-- Name: household_member household_member_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_member
    ADD CONSTRAINT household_member_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE CASCADE;

--
-- Name: household_member household_member_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.household_member
    ADD CONSTRAINT household_member_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: institutions institutions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.institutions
    ADD CONSTRAINT institutions_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: period_payment_charges period_payment_charges_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payment_charges
    ADD CONSTRAINT period_payment_charges_period_id_fkey FOREIGN KEY (period_id) REFERENCES public.card_periods(id) ON DELETE CASCADE;

--
-- Name: period_payment_charges period_payment_charges_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payment_charges
    ADD CONSTRAINT period_payment_charges_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE CASCADE;

--
-- Name: period_payments period_payments_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payments
    ADD CONSTRAINT period_payments_period_id_fkey FOREIGN KEY (period_id) REFERENCES public.card_periods(id) ON DELETE CASCADE;

--
-- Name: period_payments period_payments_settles_currency_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payments
    ADD CONSTRAINT period_payments_settles_currency_fkey FOREIGN KEY (settles_currency) REFERENCES public.currencies(code);

--
-- Name: period_payments period_payments_stamp_tax_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payments
    ADD CONSTRAINT period_payments_stamp_tax_transaction_id_fkey FOREIGN KEY (stamp_tax_transaction_id) REFERENCES public.transactions(id) ON DELETE SET NULL;

--
-- Name: period_payments period_payments_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.period_payments
    ADD CONSTRAINT period_payments_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE RESTRICT;

--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: recurrence_instances recurrence_instances_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

--
-- Name: recurrence_instances recurrence_instances_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

--
-- Name: recurrence_instances recurrence_instances_confirmed_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_confirmed_transaction_id_fkey FOREIGN KEY (confirmed_transaction_id) REFERENCES public.transactions(id) ON DELETE SET NULL;

--
-- Name: recurrence_instances recurrence_instances_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: recurrence_instances recurrence_instances_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE SET NULL;

--
-- Name: recurrence_instances recurrence_instances_recurrence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_recurrence_id_fkey FOREIGN KEY (recurrence_id) REFERENCES public.recurrences(id) ON DELETE CASCADE;

--
-- Name: recurrence_instances recurrence_instances_subcategory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_subcategory_id_fkey FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id) ON DELETE RESTRICT;

--
-- Name: recurrence_instances recurrence_instances_transfer_destination_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_transfer_destination_account_id_fkey FOREIGN KEY (transfer_destination_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

--
-- Name: recurrence_instances recurrence_instances_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_instances
    ADD CONSTRAINT recurrence_instances_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: recurrence_pauses recurrence_pauses_recurrence_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_pauses
    ADD CONSTRAINT recurrence_pauses_recurrence_fk FOREIGN KEY (recurrence_id, user_id) REFERENCES public.recurrences(id, user_id) ON DELETE CASCADE;

--
-- Name: recurrence_pauses recurrence_pauses_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_pauses
    ADD CONSTRAINT recurrence_pauses_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: recurrence_schedule_versions recurrence_schedule_versions_recurrence_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_schedule_versions
    ADD CONSTRAINT recurrence_schedule_versions_recurrence_fk FOREIGN KEY (recurrence_id, user_id) REFERENCES public.recurrences(id, user_id) ON DELETE CASCADE;

--
-- Name: recurrence_schedule_versions recurrence_schedule_versions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_schedule_versions
    ADD CONSTRAINT recurrence_schedule_versions_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: recurrence_suggestion_dismissals recurrence_suggestion_dismissals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrence_suggestion_dismissals
    ADD CONSTRAINT recurrence_suggestion_dismissals_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: recurrences recurrences_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

--
-- Name: recurrences recurrences_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

--
-- Name: recurrences recurrences_created_from_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_created_from_transaction_id_fkey FOREIGN KEY (created_from_transaction_id) REFERENCES public.transactions(id) ON DELETE RESTRICT;

--
-- Name: recurrences recurrences_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: recurrences recurrences_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE SET NULL;

--
-- Name: recurrences recurrences_subcategory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_subcategory_id_fkey FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id) ON DELETE RESTRICT;

--
-- Name: recurrences recurrences_transfer_destination_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_transfer_destination_account_id_fkey FOREIGN KEY (transfer_destination_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

--
-- Name: recurrences recurrences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurrences
    ADD CONSTRAINT recurrences_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: savings_purpose_allocation savings_purpose_allocation_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.savings_purpose_allocation
    ADD CONSTRAINT savings_purpose_allocation_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: savings_purpose_allocation savings_purpose_allocation_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.savings_purpose_allocation
    ADD CONSTRAINT savings_purpose_allocation_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.savings_purpose(id) ON DELETE CASCADE;

--
-- Name: savings_purpose_allocation savings_purpose_allocation_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.savings_purpose_allocation
    ADD CONSTRAINT savings_purpose_allocation_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: savings_purpose savings_purpose_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.savings_purpose
    ADD CONSTRAINT savings_purpose_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: settlement settlement_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: settlement settlement_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE CASCADE;

--
-- Name: settlement settlement_payer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_payer_id_fkey FOREIGN KEY (payer_id) REFERENCES neon_auth."user"(id) ON DELETE RESTRICT;

--
-- Name: settlement settlement_payer_movement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_payer_movement_id_fkey FOREIGN KEY (payer_movement_id) REFERENCES public.transactions(id) ON DELETE CASCADE;

--
-- Name: settlement settlement_receiver_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES neon_auth."user"(id) ON DELETE RESTRICT;

--
-- Name: settlement settlement_receiver_movement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_receiver_movement_id_fkey FOREIGN KEY (receiver_movement_id) REFERENCES public.transactions(id) ON DELETE SET NULL;

--
-- Name: settlement settlement_reverses_settlement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlement
    ADD CONSTRAINT settlement_reverses_settlement_id_fkey FOREIGN KEY (reverses_settlement_id) REFERENCES public.settlement(id) ON DELETE SET NULL;

--
-- Name: shared_expense_split shared_expense_split_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shared_expense_split
    ADD CONSTRAINT shared_expense_split_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE CASCADE;

--
-- Name: shared_expense_split shared_expense_split_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shared_expense_split
    ADD CONSTRAINT shared_expense_split_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE CASCADE;

--
-- Name: shared_expense_split shared_expense_split_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shared_expense_split
    ADD CONSTRAINT shared_expense_split_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: subcategories subcategories_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;

--
-- Name: subcategories subcategories_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE SET NULL;

--
-- Name: subcategories subcategories_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcategories
    ADD CONSTRAINT subcategories_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: transactions transactions_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

--
-- Name: transactions transactions_card_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_card_period_id_fkey FOREIGN KEY (card_period_id) REFERENCES public.card_periods(id) ON DELETE RESTRICT;

--
-- Name: transactions transactions_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

--
-- Name: transactions transactions_currency_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_currency_code_fkey FOREIGN KEY (currency_code) REFERENCES public.currencies(code);

--
-- Name: transactions transactions_destination_currency_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_destination_currency_fkey FOREIGN KEY (destination_currency) REFERENCES public.currencies(code);

--
-- Name: transactions transactions_household_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_household_id_fkey FOREIGN KEY (household_id) REFERENCES public.household(id) ON DELETE SET NULL;

--
-- Name: transactions transactions_linked_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_linked_transaction_id_fkey FOREIGN KEY (linked_transaction_id) REFERENCES public.transactions(id) ON DELETE CASCADE;

--
-- Name: transactions transactions_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.transactions(id) ON DELETE CASCADE;

--
-- Name: transactions transactions_subcategory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_subcategory_id_fkey FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id) ON DELETE RESTRICT;

--
-- Name: transactions transactions_transfer_destination_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_transfer_destination_account_id_fkey FOREIGN KEY (transfer_destination_account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

--
-- Name: transactions transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

--
-- Name: user_guidance_events user_guidance_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_guidance_events
    ADD CONSTRAINT user_guidance_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

--
-- Name: account_currencies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.account_currencies ENABLE ROW LEVEL SECURITY;

--
-- Name: accounts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

--
-- Name: card_networks authenticated users can read card_networks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "authenticated users can read card_networks" ON public.card_networks FOR SELECT TO authenticated USING (true);

--
-- Name: categories authenticated users can read categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "authenticated users can read categories" ON public.categories FOR SELECT TO authenticated USING (((user_id IS NULL) OR (user_id = auth.uid()) OR ((household_id IS NOT NULL) AND public.is_household_member(household_id))));

--
-- Name: currencies authenticated users can read currencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "authenticated users can read currencies" ON public.currencies FOR SELECT TO authenticated USING (true);

--
-- Name: subcategories authenticated users can read subcategories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "authenticated users can read subcategories" ON public.subcategories FOR SELECT TO authenticated USING (((user_id IS NULL) OR (user_id = auth.uid()) OR ((household_id IS NOT NULL) AND public.is_household_member(household_id))));

--
-- Name: availability_reserve; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.availability_reserve ENABLE ROW LEVEL SECURITY;

--
-- Name: card_networks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.card_networks ENABLE ROW LEVEL SECURITY;

--
-- Name: card_periods; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.card_periods ENABLE ROW LEVEL SECURITY;

--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: household_member creator inserts self as first member; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "creator inserts self as first member" ON public.household_member FOR INSERT WITH CHECK (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM public.household h
  WHERE ((h.id = household_member.household_id) AND (h.created_by = auth.uid())))) AND (NOT (EXISTS ( SELECT 1
   FROM public.household_member m
  WHERE (m.household_id = household_member.household_id))))));

--
-- Name: currencies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;

--
-- Name: household; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.household ENABLE ROW LEVEL SECURITY;

--
-- Name: household_invite; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.household_invite ENABLE ROW LEVEL SECURITY;

--
-- Name: household_member; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.household_member ENABLE ROW LEVEL SECURITY;

--
-- Name: institutions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;

--
-- Name: categories members can delete own or household categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members can delete own or household categories" ON public.categories FOR DELETE TO authenticated USING (((user_id = auth.uid()) OR ((household_id IS NOT NULL) AND public.is_household_member(household_id))));

--
-- Name: subcategories members can delete own or household subcategories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members can delete own or household subcategories" ON public.subcategories FOR DELETE TO authenticated USING (((user_id = auth.uid()) OR ((household_id IS NOT NULL) AND public.is_household_member(household_id))));

--
-- Name: categories members can update own or household categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members can update own or household categories" ON public.categories FOR UPDATE TO authenticated USING (((user_id = auth.uid()) OR ((household_id IS NOT NULL) AND public.is_household_member(household_id)))) WITH CHECK (((user_id IS NOT NULL) AND ((household_id IS NULL) OR public.is_household_member(household_id))));

--
-- Name: subcategories members can update own or household subcategories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members can update own or household subcategories" ON public.subcategories FOR UPDATE TO authenticated USING (((user_id = auth.uid()) OR ((household_id IS NOT NULL) AND public.is_household_member(household_id)))) WITH CHECK (((user_id IS NOT NULL) AND ((household_id IS NULL) OR public.is_household_member(household_id))));

--
-- Name: household_invite members create invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members create invites" ON public.household_invite FOR INSERT WITH CHECK ((public.is_household_member(household_id) AND (invited_by = auth.uid())));

--
-- Name: household_invite members read household invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members read household invites" ON public.household_invite FOR SELECT USING (public.is_household_member(household_id));

--
-- Name: household_member members select household members; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members select household members" ON public.household_member FOR SELECT USING (public.is_household_member(household_id));

--
-- Name: settlement members select household settlements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members select household settlements" ON public.settlement FOR SELECT USING (public.is_household_member(household_id));

--
-- Name: shared_expense_split members select household splits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members select household splits" ON public.shared_expense_split FOR SELECT USING (public.is_household_member(household_id));

--
-- Name: household members select own household; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members select own household" ON public.household FOR SELECT USING (((created_by = auth.uid()) OR public.is_household_member(id)));

--
-- Name: household members update own household; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "members update own household" ON public.household FOR UPDATE USING (public.is_household_member(id)) WITH CHECK (public.is_household_member(id));

--
-- Name: shared_expense_split owner deletes own splits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owner deletes own splits" ON public.shared_expense_split FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.transactions t
  WHERE ((t.id = shared_expense_split.transaction_id) AND (t.user_id = auth.uid())))));

--
-- Name: shared_expense_split owner inserts own splits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owner inserts own splits" ON public.shared_expense_split FOR INSERT WITH CHECK ((public.is_household_member(household_id) AND (EXISTS ( SELECT 1
   FROM public.transactions t
  WHERE ((t.id = shared_expense_split.transaction_id) AND (t.user_id = auth.uid()))))));

--
-- Name: shared_expense_split owner updates own splits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owner updates own splits" ON public.shared_expense_split FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.transactions t
  WHERE ((t.id = shared_expense_split.transaction_id) AND (t.user_id = auth.uid())))));

--
-- Name: period_payment_charges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.period_payment_charges ENABLE ROW LEVEL SECURITY;

--
-- Name: period_payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.period_payments ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: recurrence_instances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recurrence_instances ENABLE ROW LEVEL SECURITY;

--
-- Name: recurrence_pauses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recurrence_pauses ENABLE ROW LEVEL SECURITY;

--
-- Name: recurrence_schedule_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recurrence_schedule_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: recurrence_suggestion_dismissals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recurrence_suggestion_dismissals ENABLE ROW LEVEL SECURITY;

--
-- Name: recurrences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recurrences ENABLE ROW LEVEL SECURITY;

--
-- Name: savings_purpose; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.savings_purpose ENABLE ROW LEVEL SECURITY;

--
-- Name: savings_purpose_allocation; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.savings_purpose_allocation ENABLE ROW LEVEL SECURITY;

--
-- Name: settlement; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.settlement ENABLE ROW LEVEL SECURITY;

--
-- Name: shared_expense_split; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shared_expense_split ENABLE ROW LEVEL SECURITY;

--
-- Name: subcategories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;

--
-- Name: transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_guidance_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_guidance_events ENABLE ROW LEVEL SECURITY;

--
-- Name: user_guidance_events user_guidance_events_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_guidance_events_insert ON public.user_guidance_events FOR INSERT WITH CHECK ((auth.uid() = user_id));

--
-- Name: user_guidance_events user_guidance_events_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_guidance_events_select ON public.user_guidance_events FOR SELECT USING ((auth.uid() = user_id));

--
-- Name: user_guidance_events user_guidance_events_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_guidance_events_update ON public.user_guidance_events FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));

--
-- Name: categories users can insert own or household categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users can insert own or household categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) AND ((household_id IS NULL) OR public.is_household_member(household_id))));

--
-- Name: subcategories users can insert own or household subcategories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users can insert own or household subcategories" ON public.subcategories FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) AND ((household_id IS NULL) OR public.is_household_member(household_id))));

--
-- Name: account_currencies users delete own account currencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own account currencies" ON public.account_currencies FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = account_currencies.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: accounts users delete own accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own accounts" ON public.accounts FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: availability_reserve users delete own availability reserves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own availability reserves" ON public.availability_reserve FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: card_periods users delete own card_periods; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own card_periods" ON public.card_periods FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = card_periods.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: savings_purpose_allocation users delete own purpose allocations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own purpose allocations" ON public.savings_purpose_allocation FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: recurrence_instances users delete own recurrence_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own recurrence_instances" ON public.recurrence_instances FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: recurrence_suggestion_dismissals users delete own recurrence_suggestion_dismissals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own recurrence_suggestion_dismissals" ON public.recurrence_suggestion_dismissals FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: recurrences users delete own recurrences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own recurrences" ON public.recurrences FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: savings_purpose users delete own savings purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own savings purposes" ON public.savings_purpose FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: transactions users delete own transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete own transactions" ON public.transactions FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: institutions users delete their own custom institutions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users delete their own custom institutions" ON public.institutions FOR DELETE TO authenticated USING ((user_id = auth.uid()));

--
-- Name: account_currencies users insert own account currencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own account currencies" ON public.account_currencies FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = account_currencies.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: accounts users insert own accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own accounts" ON public.accounts FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: availability_reserve users insert own availability reserves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own availability reserves" ON public.availability_reserve FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: card_periods users insert own card_periods; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own card_periods" ON public.card_periods FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = card_periods.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: household users insert own household; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own household" ON public.household FOR INSERT WITH CHECK ((created_by = auth.uid()));

--
-- Name: savings_purpose_allocation users insert own purpose allocations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own purpose allocations" ON public.savings_purpose_allocation FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: recurrence_instances users insert own recurrence_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own recurrence_instances" ON public.recurrence_instances FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: recurrence_suggestion_dismissals users insert own recurrence_suggestion_dismissals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own recurrence_suggestion_dismissals" ON public.recurrence_suggestion_dismissals FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: recurrences users insert own recurrences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own recurrences" ON public.recurrences FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: savings_purpose users insert own savings purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own savings purposes" ON public.savings_purpose FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: transactions users insert own transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert own transactions" ON public.transactions FOR INSERT WITH CHECK ((user_id = auth.uid()));

--
-- Name: institutions users insert their own custom institutions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users insert their own custom institutions" ON public.institutions FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));

--
-- Name: institutions users read catalog and their own custom institutions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users read catalog and their own custom institutions" ON public.institutions FOR SELECT TO authenticated USING (((user_id IS NULL) OR (user_id = auth.uid())));

--
-- Name: profiles users read own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users read own profile" ON public.profiles FOR SELECT USING ((auth.uid() = id));

--
-- Name: savings_purpose_allocation users read own purpose allocations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users read own purpose allocations" ON public.savings_purpose_allocation FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: savings_purpose users read own savings purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users read own savings purposes" ON public.savings_purpose FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: household_member users remove themselves from household; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users remove themselves from household" ON public.household_member FOR DELETE USING ((user_id = auth.uid()));

--
-- Name: account_currencies users select own account currencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own account currencies" ON public.account_currencies FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = account_currencies.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: accounts users select own accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own accounts" ON public.accounts FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: availability_reserve users select own availability reserves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own availability reserves" ON public.availability_reserve FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: card_periods users select own card_periods; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own card_periods" ON public.card_periods FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = card_periods.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: period_payment_charges users select own period_payment_charges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own period_payment_charges" ON public.period_payment_charges FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (public.card_periods cp
     JOIN public.accounts a ON ((a.id = cp.account_id)))
  WHERE ((cp.id = period_payment_charges.period_id) AND (a.user_id = auth.uid())))));

--
-- Name: period_payments users select own period_payments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own period_payments" ON public.period_payments FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (public.card_periods cp
     JOIN public.accounts a ON ((a.id = cp.account_id)))
  WHERE ((cp.id = period_payments.period_id) AND (a.user_id = auth.uid())))));

--
-- Name: recurrence_instances users select own recurrence_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own recurrence_instances" ON public.recurrence_instances FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: recurrence_pauses users select own recurrence_pauses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own recurrence_pauses" ON public.recurrence_pauses FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: recurrence_schedule_versions users select own recurrence_schedule_versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own recurrence_schedule_versions" ON public.recurrence_schedule_versions FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: recurrence_suggestion_dismissals users select own recurrence_suggestion_dismissals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own recurrence_suggestion_dismissals" ON public.recurrence_suggestion_dismissals FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: recurrences users select own recurrences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own recurrences" ON public.recurrences FOR SELECT USING ((user_id = auth.uid()));

--
-- Name: transactions users select own transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users select own transactions" ON public.transactions FOR SELECT USING (((user_id = auth.uid()) OR ((is_shared = true) AND (household_id IS NOT NULL) AND public.is_household_member(household_id))));

--
-- Name: account_currencies users update own account currencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own account currencies" ON public.account_currencies FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = account_currencies.account_id) AND (a.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = account_currencies.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: accounts users update own accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own accounts" ON public.accounts FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: availability_reserve users update own availability reserves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own availability reserves" ON public.availability_reserve FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: card_periods users update own card_periods; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own card_periods" ON public.card_periods FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = card_periods.account_id) AND (a.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.accounts a
  WHERE ((a.id = card_periods.account_id) AND (a.user_id = auth.uid())))));

--
-- Name: profiles users update own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own profile" ON public.profiles FOR UPDATE USING ((auth.uid() = id));

--
-- Name: savings_purpose_allocation users update own purpose allocations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own purpose allocations" ON public.savings_purpose_allocation FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: recurrence_instances users update own recurrence_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own recurrence_instances" ON public.recurrence_instances FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: recurrence_suggestion_dismissals users update own recurrence_suggestion_dismissals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own recurrence_suggestion_dismissals" ON public.recurrence_suggestion_dismissals FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: recurrences users update own recurrences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own recurrences" ON public.recurrences FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: savings_purpose users update own savings purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own savings purposes" ON public.savings_purpose FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: transactions users update own transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update own transactions" ON public.transactions FOR UPDATE USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

--
-- Name: institutions users update their own custom institutions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "users update their own custom institutions" ON public.institutions FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

-- ── First sign-in: profile and default account ──────────────────────────────
-- Replaces the two triggers on the Supabase users table. Idempotent by the
-- profile: if the caller already has one (an account copied from Supabase, or
-- any later sign-in) it does nothing, so nobody ever gets a second Billetera —
-- whatever they renamed or archived theirs to. Two concurrent calls are safe:
-- only the one whose profile insert lands creates the account.
--
-- `initial_balance_date` is the financial "today" in the person's own
-- `profiles.financial_timezone` (the column's default, Buenos Aires, for now),
-- not `current_date`: the server runs in UTC, and the Supabase trigger dated an
-- account opened at 22:00 in Argentina on the next day.

CREATE FUNCTION public.ensure_user_bootstrap() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_uid uuid := auth.uid();
  v_inserted integer;
  v_account_id uuid;
  v_today date;
begin
  if v_uid is null then
    raise exception 'ensure_user_bootstrap: not signed in' using errcode = '28000';
  end if;

  insert into public.profiles (id, full_name, email)
  select u.id, coalesce(u.name, ''), u.email
    from neon_auth."user" u
   where u.id = v_uid
  on conflict (id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return;
  end if;

  select (now() at time zone p.financial_timezone)::date
    into v_today
    from public.profiles p
   where p.id = v_uid;

  insert into public.accounts (user_id, name, type, institution_id)
  values (v_uid, 'Billetera', 'cash', null)
  returning id into v_account_id;

  insert into public.account_currencies (account_id, currency_code, initial_balance, initial_balance_date)
  values
    (v_account_id, 'ARS', 0, v_today),
    (v_account_id, 'USD', 0, v_today);
end;
$$;

REVOKE ALL ON FUNCTION public.ensure_user_bootstrap() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_user_bootstrap() TO authenticated;

-- ── Permissions ─────────────────────────────────────────────────────────────

GRANT USAGE ON SCHEMA public TO authenticated;

-- Tables: the four DML privileges, nothing else (no TRUNCATE, which ignores RLS).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.account_currencies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.availability_reserve TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.card_networks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.card_periods TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.currencies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.household TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.household_invite TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.household_member TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.institutions TO authenticated;
GRANT SELECT ON TABLE public.period_payment_charges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.period_payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recurrence_instances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recurrence_pauses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recurrence_schedule_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recurrence_suggestion_dismissals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recurrences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.savings_purpose TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.savings_purpose_allocation TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.settlement TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.shared_expense_split TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.subcategories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_guidance_events TO authenticated;

-- Functions: nobody by default; authenticated gets EXECUTE on everything callable.
-- Trigger functions get no grant: Postgres checks EXECUTE only when the trigger is created.
REVOKE ALL ON FUNCTION public.assert_purpose_allocation_fits() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.card_period_pending(p_period_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.card_period_pending(p_period_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.confirm_running_cycle(p_period_id uuid, p_next_end_date date, p_next_due_date date, p_plan jsonb, p_projected_end date, p_projected_due date, p_expected jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_running_cycle(p_period_id uuid, p_next_end_date date, p_next_due_date date, p_plan jsonb, p_projected_end date, p_projected_due date, p_expected jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.confirm_settlement(p_settlement_id uuid, p_account_id uuid, p_date date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_settlement(p_settlement_id uuid, p_account_id uuid, p_date date) TO authenticated;
REVOKE ALL ON FUNCTION public.delete_movement_unlinking_seed(p_transaction_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_movement_unlinking_seed(p_transaction_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.detach_household_classifications(p_household_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.detach_household_classifications(p_household_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.fn_institution_custom_defaults() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_account_balance_sums(p_account_ids uuid[], p_today date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_account_balance_sums(p_account_ids uuid[], p_today date) TO authenticated;
REVOKE ALL ON FUNCTION public.get_available_sums(p_today date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_available_sums(p_today date) TO authenticated;
REVOKE ALL ON FUNCTION public.get_household_member_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_household_member_profiles() TO authenticated;
REVOKE ALL ON FUNCTION public.get_movements_page(p_filters jsonb, p_limit integer, p_offset integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_movements_page(p_filters jsonb, p_limit integer, p_offset integer) TO authenticated;
REVOKE ALL ON FUNCTION public.get_owned_account_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_owned_account_ids() TO authenticated;
REVOKE ALL ON FUNCTION public.get_purpose_sums(p_today date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_purpose_sums(p_today date) TO authenticated;
REVOKE ALL ON FUNCTION public.get_reserve_flow_sums(p_from date, p_to date, p_today date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_reserve_flow_sums(p_from date, p_to date, p_today date) TO authenticated;
REVOKE ALL ON FUNCTION public.is_household_member(p_household_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_household_member(p_household_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.join_household_by_code(p_code text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_household_by_code(p_code text) TO authenticated;
REVOKE ALL ON FUNCTION public.pay_card_period_legs(p_period_id uuid, p_payments jsonb, p_today date, p_charges jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pay_card_period_legs(p_period_id uuid, p_payments jsonb, p_today date, p_charges jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.pay_card_period_legs(p_period_id uuid, p_payments jsonb, p_today date, p_stamp_tax_amount numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pay_card_period_legs(p_period_id uuid, p_payments jsonb, p_today date, p_stamp_tax_amount numeric) TO authenticated;
REVOKE ALL ON FUNCTION public.promote_classification_to_household(p_household_id uuid, p_category_id uuid, p_subcategory_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.promote_classification_to_household(p_household_id uuid, p_category_id uuid, p_subcategory_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_admits_occurrence(p_id uuid, p_date date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_admits_occurrence(p_id uuid, p_date date) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_calendar_around(p_id uuid, p_date date, p_before integer, p_after integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_calendar_around(p_id uuid, p_date date, p_before integer, p_after integer) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_candidate_effective_dates(p_anchor date, p_interval_count integer, p_interval_unit text, p_from date, p_end_date date, p_remaining integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_candidate_effective_dates(p_anchor date, p_interval_count integer, p_interval_unit text, p_from date, p_end_date date, p_remaining integer) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_instance_compat() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recurrence_link_candidates(p_recurrence_id uuid, p_due_date date, p_widen boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_link_candidates(p_recurrence_id uuid, p_due_date date, p_widen boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_link_movement(p_recurrence_id uuid, p_due_date date, p_transaction_id uuid, p_confirm_conversion boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_link_movement(p_recurrence_id uuid, p_due_date date, p_transaction_id uuid, p_confirm_conversion boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_movement_linkable(t public.transactions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_movement_linkable(t public.transactions) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_positions_before(p_id uuid, p_floor date, p_anchor date, p_interval_count integer, p_interval_unit text, p_seed date, p_max integer, p_end_date date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_positions_before(p_id uuid, p_floor date, p_anchor date, p_interval_count integer, p_interval_unit text, p_seed date, p_max integer, p_end_date date) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_positions_spent(p_id uuid, p_today date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_positions_spent(p_id uuid, p_today date) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_positions_spent_batch(p_ids uuid[], p_today date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_positions_spent_batch(p_ids uuid[], p_today date) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_reconstruct_from_guard() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recurrence_resolve_schedule_effective_from() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recurrence_split_matches(p_transaction_id uuid, p_default_split jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_split_matches(p_transaction_id uuid, p_default_split jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_step_interval(p_interval_unit text, p_interval_count integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_step_interval(p_interval_unit text, p_interval_count integer) TO authenticated;
REVOKE ALL ON FUNCTION public.recurrence_sync_schedule_and_pauses() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recurrence_unlink_movement(p_instance_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recurrence_unlink_movement(p_instance_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.register_settlement(p_account_id uuid, p_amount numeric, p_currency text, p_date date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_settlement(p_account_id uuid, p_amount numeric, p_currency text, p_date date) TO authenticated;
REVOKE ALL ON FUNCTION public.reverse_settlement(p_settlement_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reverse_settlement(p_settlement_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.revert_card_period_payment(p_period_id uuid, p_group_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revert_card_period_payment(p_period_id uuid, p_group_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.settlement_is_live(s public.settlement) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.settlement_is_live(s public.settlement) TO authenticated;
REVOKE ALL ON FUNCTION public.settlements_blocking_movement(p_transaction_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.settlements_blocking_movement(p_transaction_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.settlements_covering(p_household_id uuid, p_currency_code text, p_from date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_block_shared_delete_with_settlement() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_block_unshare_with_settlement() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_category_household_cascades() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_credit_initial_balance() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_credit_transaction_invariants() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_household_member_max_two() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_no_splits_when_unshared() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_occurrence_back_to_review() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_one_active_household_per_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_period_payment_amount_matches() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_period_payment_row_invariants() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_reimbursement_invariants() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_reopen_occurrence_on_delete() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_shared_recurrence_promotes_classification() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_shared_row_promotes_classification() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_split_owner_is_member() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_splits_sum_total() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_fn_subcategory_inherits_household() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unshare_movement(p_root_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unshare_movement(p_root_id uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.update_recurrence_schedule(p_id uuid, p_patch jsonb, p_schedule_effective_from date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_recurrence_schedule(p_id uuid, p_patch jsonb, p_schedule_effective_from date) TO authenticated;
REVOKE ALL ON FUNCTION public.write_reserve(p_amount numeric, p_currency text, p_date date, p_purpose_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.write_reserve(p_amount numeric, p_currency text, p_date date, p_purpose_id uuid) TO authenticated;

COMMIT;
