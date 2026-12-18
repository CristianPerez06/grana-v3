-- =============================================================================
-- 0006_movements_page_is_recurring.sql — the ↻ mark travels with each row of
-- the Activity list.
--
-- Comments in English per AGENTS.md.
--
-- WHY. Change `recurrence-mark-from-database`. The apps used to load a page
-- and then ask `recurrence_instances` which of its rows were recurring, with
-- every id in the request's address. With hundreds of ids the address grew past
-- what the server accepts, the request was refused before any answer (the
-- browser reported it as CORS) and the ↻ silently disappeared. The database
-- already knows the answer — `movements_matching` filters on it for
-- «Solo recurrentes» — so the page now returns it per row.
--
-- WHAT. `get_movements_page` as in 0005, plus one key per row:
--   'is_recurring' — true when the row confirmed an occurrence of a rule
--   (`recurrence_instances.confirmed_transaction_id`). Nothing is removed, so
--   this can run before the code that reads it.
--
-- ROLLBACK. Re-apply `get_movements_page` from 0005. Code that reads the key
-- treats its absence as false.
--
-- Run it once, after 0005, from the SQL Editor of the target branch. Then press
-- «Refresh schema cache» on the Data API page.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_movements_page(p_filters jsonb DEFAULT '{}'::jsonb, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS SETOF jsonb
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
with f as (
  select public.current_user_id() as me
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
    -- Whether the row confirmed an occurrence of a recurring rule: the ↻ mark.
    -- Same relation `movements_matching` uses for `recurringOnly`.
    'is_recurring', exists (select 1 from recurrence_instances ri
                             where ri.confirmed_transaction_id = t.id),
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
cross join public.movements_matching(p_filters) t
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
order by t.date desc, t.created_at desc, t.id desc
limit p_limit + 1 offset p_offset
$$;

REVOKE ALL ON FUNCTION public.get_movements_page(p_filters jsonb, p_limit integer, p_offset integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_movements_page(p_filters jsonb, p_limit integer, p_offset integer) TO authenticated;

COMMIT;
