-- Tarjetas — impuestos sobre consumos en dólares al pagar un resumen.
--
-- Run AFTER 0078_one_due_date_per_month.sql.
--
-- Change: openspec/changes/card-statement-taxes-on-payment/
--
-- Supabase es online-only: se aplica pegando este archivo en el SQL Editor del
-- dashboard. Corre en una sola transacción. CAMBIA el contrato público (columnas de
-- `accounts`, una tabla y una sobrecarga de `pay_card_period_legs`), así que
-- `packages/supabase/src/types.ts` se actualiza a mano en el mismo cambio.
--
-- ═══════════════════════════════════════════════════════════════════════════
-- El defecto
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Un resumen con consumos en dólares, pagado pesificando esos dólares, trae
-- impuestos que el pago no sabía registrar: un sello sobre los dólares —aparte del
-- sello sobre los pesos— y tres percepciones (RG 5617 a cuenta de Ganancias, IVA
-- RG 4240 sobre servicios digitales e Ingresos Brutos). El usuario los cargaba a
-- mano como consumos, uno por uno y antes de pagar, y sumaba los dos sellos en un
-- único campo.
--
-- Si los dólares se cancelan CON dólares, el banco no cobra ninguno de estos
-- impuestos: ese camino queda exactamente como estaba.
--
-- ═══════════════════════════════════════════════════════════════════════════
-- Qué hace
-- ═══════════════════════════════════════════════════════════════════════════
--
--   1. Cuatro tasas aprendidas por tarjeta en `accounts`, como `stamp_tax_rate`.
--   2. Tres subcategorías de sistema bajo `impuestos`.
--   3. `period_payment_charges`: el vínculo pago ↔ cada impuesto que registró.
--   4. `pay_card_period_legs(…, p_charges jsonb)`: una lista cerrada de impuestos en
--      lugar de un monto de sello. La firma vieja queda como envoltorio, para que la
--      app nativa ya instalada siga pagando hasta que se actualice.
--   5. `revert_card_period_payment` borra todos los impuestos vinculados.
--
-- NO ES DESTRUCTIVA: no toca pagos existentes. Los pagos anteriores se siguen
-- revirtiendo por `period_payments.stamp_tax_transaction_id` o por la heurística de
-- 0050, sin cambios.

begin;

-- ═══════════════════════════════════════════════════════════════════════════
-- 1 · Las tasas aprendidas por tarjeta
-- ═══════════════════════════════════════════════════════════════════════════

-- Mismo patrón que `stamp_tax_rate` (0046): NULL mientras no se conoce, solo en
-- tarjetas, estrictamente entre 0 y 1. Las deriva `payCardPeriod` (@grana/cards)
-- fuera de la transacción del pago: es un aprendizaje, no un hecho contable.
alter table public.accounts
  add column if not exists usd_stamp_tax_rate           numeric null,
  add column if not exists income_tax_perception_rate   numeric null,
  add column if not exists digital_services_vat_rate    numeric null,
  add column if not exists gross_income_perception_rate numeric null;

alter table public.accounts
  drop constraint if exists chk_usd_stamp_tax_rate_range,
  add constraint chk_usd_stamp_tax_rate_range check (
    usd_stamp_tax_rate is null or (usd_stamp_tax_rate > 0 and usd_stamp_tax_rate < 1)
  ),
  drop constraint if exists chk_income_tax_perception_rate_range,
  add constraint chk_income_tax_perception_rate_range check (
    income_tax_perception_rate is null or (income_tax_perception_rate > 0 and income_tax_perception_rate < 1)
  ),
  drop constraint if exists chk_digital_services_vat_rate_range,
  add constraint chk_digital_services_vat_rate_range check (
    digital_services_vat_rate is null or (digital_services_vat_rate > 0 and digital_services_vat_rate < 1)
  ),
  drop constraint if exists chk_gross_income_perception_rate_range,
  add constraint chk_gross_income_perception_rate_range check (
    gross_income_perception_rate is null or (gross_income_perception_rate > 0 and gross_income_perception_rate < 1)
  );

-- Reescribe la de 0046 sumando las cuatro columnas nuevas: una tasa de impuestos de
-- tarjeta en una cuenta que no es tarjeta es un dato sin sentido.
alter table public.accounts
  drop constraint if exists chk_credit_columns_only_for_credit,
  add constraint chk_credit_columns_only_for_credit check (
    type::text = 'credit' or (
      credit_limit is null
      and network_id is null
      and other_network_name is null
      and stamp_tax_rate is null
      and usd_stamp_tax_rate is null
      and income_tax_perception_rate is null
      and digital_services_vat_rate is null
      and gross_income_perception_rate is null
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 2 · Las subcategorías de sistema
-- ═══════════════════════════════════════════════════════════════════════════

-- El sello sobre dólares usa `impuesto-de-sellos`, la que ya existe. Las otras tres
-- son nuevas; la RG 5617 tiene la suya para poder ver cuánto hay para recuperar.
-- `on conflict do nothing` sobre `unique (category_id, canonical_name)`: correrla dos
-- veces no duplica nada.
insert into public.subcategories (category_id, name, canonical_name)
select c.id, s.name, s.canonical_name
  from (values
    ('Percepción a cuenta de Ganancias', 'percepcion-ganancias'),
    ('IVA servicios digitales',          'iva-servicios-digitales'),
    ('Percepción de Ingresos Brutos',    'percepcion-iibb')
  ) as s(name, canonical_name)
  join public.categories c on c.canonical_name = 'impuestos' and c.user_id is null
on conflict do nothing;

-- ═══════════════════════════════════════════════════════════════════════════
-- 3 · `period_payment_charges` — el vínculo pago ↔ impuesto
-- ═══════════════════════════════════════════════════════════════════════════

-- Una fila por impuesto registrado. Reemplaza, para los pagos nuevos, a
-- `period_payments.stamp_tax_transaction_id`, que es UNA columna colgada de UNA pata
-- y no alcanza para cinco impuestos.
--
-- `transaction_id` ON DELETE CASCADE: si el usuario borra a mano un impuesto, se va su
-- vínculo y nada más — ni se bloquea el borrado ni se toca el resto del pago.
create table if not exists public.period_payment_charges (
  id               uuid primary key default gen_random_uuid(),
  period_id        uuid not null references public.card_periods(id) on delete cascade,
  payment_group_id uuid not null,
  transaction_id   uuid not null unique references public.transactions(id) on delete cascade,
  kind             text not null,
  created_at       timestamptz not null default now(),
  constraint chk_period_payment_charge_kind check (kind in (
    'stamp_ars', 'stamp_usd', 'perception_income_tax',
    'vat_digital_services', 'perception_gross_income'
  )),
  -- Un impuesto de cada tipo por operación.
  constraint uq_period_payment_charge_kind unique (period_id, payment_group_id, kind)
);

create index if not exists idx_period_payment_charges_group
  on public.period_payment_charges (period_id, payment_group_id);

alter table public.period_payment_charges enable row level security;

-- Solo lectura para el dueño, igual que `period_payments`. Las escrituras vienen
-- únicamente de los dos RPC SECURITY DEFINER: un vínculo borrado a mano dejaría un
-- impuesto que deshacer el pago ya no encuentra.
drop policy if exists "users select own period_payment_charges" on public.period_payment_charges;
create policy "users select own period_payment_charges" on public.period_payment_charges
  for select using (
    exists (
      select 1 from public.card_periods cp
        join public.accounts a on a.id = cp.account_id
       where cp.id = period_payment_charges.period_id and a.user_id = auth.uid()
    )
  );

revoke insert, update, delete on public.period_payment_charges from anon, authenticated;
grant select on public.period_payment_charges to authenticated;

-- ═══════════════════════════════════════════════════════════════════════════
-- 4 · `pay_card_period_legs` con lista de impuestos
-- ═══════════════════════════════════════════════════════════════════════════

-- Copia de la función de 0061 con un solo cambio: el bloque del sello pasa a ser el
-- bloque de impuestos. Lo demás —lock, propiedad, patas, cobertura, barrido— es el
-- mismo texto.
--
-- `p_charges` NO tiene default, a propósito: con default, una llamada de tres
-- argumentos sería ambigua entre esta sobrecarga y la vieja, y PostgREST la rechaza.
--
-- El ORDEN dentro del bloque es lo que hace el banco:
--   1. las percepciones,
--   2. la base del sello en pesos, congelada acá: ya incluye las percepciones,
--   3. los dos sellos.
-- En el caso real, 0,1% × $33.759,51 = $33,76 solo cuenta si la base incluye las
-- percepciones. Y ningún sello entra en su propia base.
create or replace function public.pay_card_period_legs(
  p_period_id uuid,
  p_payments  jsonb,
  p_today     date,
  p_charges   jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $pay$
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
$pay$;

revoke execute on function public.pay_card_period_legs(uuid, jsonb, date, jsonb) from public;
grant  execute on function public.pay_card_period_legs(uuid, jsonb, date, jsonb) to authenticated;

-- La firma vieja, como envoltorio. La app nativa instalada la sigue llamando con
-- `p_stamp_tax_amount`; sin ella, esos usuarios no podrían pagar hasta actualizar.
-- PostgREST elige la sobrecarga por los nombres de los argumentos.
--
-- SECURITY INVOKER: no escribe nada por sí misma; la que escribe es la nueva, que
-- verifica la propiedad adentro.
create or replace function public.pay_card_period_legs(
  p_period_id        uuid,
  p_payments         jsonb,
  p_today            date,
  p_stamp_tax_amount numeric(18,2) default 0
)
returns jsonb
language sql
security invoker
set search_path = public
as $wrap$
  select public.pay_card_period_legs(
    p_period_id,
    p_payments,
    p_today,
    case when coalesce(p_stamp_tax_amount, 0) > 0
         then jsonb_build_array(jsonb_build_object('kind', 'stamp_ars', 'amount', p_stamp_tax_amount))
         else '[]'::jsonb
    end
  );
$wrap$;

revoke execute on function public.pay_card_period_legs(uuid, jsonb, date, numeric) from public;
grant  execute on function public.pay_card_period_legs(uuid, jsonb, date, numeric) to authenticated;

-- ═══════════════════════════════════════════════════════════════════════════
-- 5 · `revert_card_period_payment` borra todos los impuestos vinculados
-- ═══════════════════════════════════════════════════════════════════════════

-- Copia de la de 0061 con un paso nuevo, (c0): antes del camino viejo del sello,
-- borra los impuestos vinculados en `period_payment_charges` de los grupos que se
-- revierten. Un pago nuevo nunca llena `stamp_tax_transaction_id`, así que el camino
-- viejo no encuentra nada y no borra dos veces.
--
-- El payload conserva `stamp_tax` y suma `charges_deleted`.
create or replace function public.revert_card_period_payment(
  p_period_id uuid,
  p_group_id  uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $revert$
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
$revert$;

revoke execute on function public.revert_card_period_payment(uuid, uuid) from public;
grant  execute on function public.revert_card_period_payment(uuid, uuid) to authenticated;

-- ═══════════════════════════════════════════════════════════════════════════
-- Self-check
-- ═══════════════════════════════════════════════════════════════════════════

DO $check$
DECLARE
  v_n int;
BEGIN
  SELECT count(*) INTO v_n FROM public.subcategories s
    JOIN public.categories c ON c.id = s.category_id
   WHERE c.canonical_name = 'impuestos' AND c.user_id IS NULL AND s.user_id IS NULL
     AND s.canonical_name IN ('impuesto-de-sellos', 'percepcion-ganancias',
                              'iva-servicios-digitales', 'percepcion-iibb');
  IF v_n <> 4 THEN
    RAISE EXCEPTION 'SELF-CHECK FAILED: expected 4 tax subcategories under impuestos, found %', v_n;
  END IF;

  -- Ninguna policy de escritura sobre el vínculo.
  SELECT count(*) INTO v_n FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'period_payment_charges' AND cmd <> 'SELECT';
  IF v_n > 0 THEN
    RAISE EXCEPTION 'SELF-CHECK FAILED: period_payment_charges has % write polic(ies)', v_n;
  END IF;

  -- Las dos firmas del pago existen. La nueva escribe, así que tiene que ser DEFINER.
  SELECT count(*) INTO v_n FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'pay_card_period_legs';
  IF v_n <> 2 THEN
    RAISE EXCEPTION 'SELF-CHECK FAILED: expected 2 pay_card_period_legs overloads, found %', v_n;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'pay_card_period_legs' AND p.prosecdef
       AND pg_get_function_identity_arguments(p.oid) LIKE '%p_charges jsonb%'
  ) THEN
    RAISE EXCEPTION 'SELF-CHECK FAILED: the p_charges overload is missing or not SECURITY DEFINER';
  END IF;

  RAISE NOTICE 'card statement taxes validated: rates, subcategories, charge links, both payment signatures.';
END $check$;

select '✓ 0079 card statement taxes applied' as status;

commit;
