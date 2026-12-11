-- =============================================================================
-- 0004_movements_page_payer_and_share.sql — the Activity list says who paid a
-- shared movement and what part of it is yours, and can filter by who paid.
--
-- Comments in English per AGENTS.md.
--
-- WHY. `get_movements_page` leaves row visibility to RLS, and RLS lets a
-- household member read the other member's shared rows. So the list already
-- shows a shared expense the other person paid — but nothing in the row said
-- so, and it read as if it were the caller's. Change `movements-become-activity`
-- also adds the «Compartido» filter with a «Pagó» sub-filter.
--
-- WHAT. Same function, three additions:
--   1. filter `paidBy` ('me' | 'other'), applied only with `onlyShared`;
--   2. `onlyShared` wins over `excludeShared` (the persisted «hide shared»
--      preference must never empty a list that asked for shared rows only);
--   3. each row carries `payer_user_id` and `own_share` (null when not shared).
-- The return type (SETOF jsonb) does not change, so CREATE OR REPLACE is enough
-- and the existing grant stays.
--
-- Run it once, after 0003, from the SQL Editor of the target branch. Then press
-- «Refresh schema cache» on the Data API page.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_movements_page(p_filters jsonb DEFAULT '{}'::jsonb, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS SETOF jsonb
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
    coalesce((p_filters->>'onlyShared')::boolean, false)    as only_shared,
    -- «Pagó»: 'me' = loaded by the caller, 'other' = loaded by the other member.
    -- Only meaningful together with onlyShared; the client never sends it alone.
    nullif(p_filters->>'paidBy', '')                         as paid_by,
    public.current_user_id()                                 as me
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
    -- Who paid (the row's owner) and the caller's own part of a shared row.
    -- A shared installment purchase keeps its split on the children, so its
    -- part is the sum of the caller's splits over them. Null when not shared.
    'payer_user_id', t.user_id,
    'own_share', case when coalesce(t.is_shared, false) then coalesce(sh.own_share, 0) else null end,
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
 -- Toggle "mostrar compartidos" (OFF ⇒ excluye is_shared). The "solo
 -- compartidos" filter wins over it: asking for both never yields an empty list.
 and (not f.exclude_shared or f.only_shared or not coalesce(t.is_shared, false))
 -- Filtro "solo compartidos" (ON ⇒ acota a is_shared).
 and (not f.only_shared or coalesce(t.is_shared, false))
 and (f.paid_by is null or not f.only_shared
      or (f.paid_by = 'me'    and t.user_id =  f.me)
      or (f.paid_by = 'other' and t.user_id <> f.me))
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
left join lateral (
  select sum(xs.amount_assigned) as own_share
    from shared_expense_split xs
   where xs.user_id = f.me
     and (xs.transaction_id = t.id
          or (t.is_parent and xs.transaction_id in (
                select ch.id from transactions ch where ch.parent_id = t.id)))
) sh on coalesce(t.is_shared, false)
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

REVOKE ALL ON FUNCTION public.get_movements_page(p_filters jsonb, p_limit integer, p_offset integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_movements_page(p_filters jsonb, p_limit integer, p_offset integer) TO authenticated;

COMMIT;
