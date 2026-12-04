begin;

-- The legacy card insert always used zero for tax. Preserve existing function
-- body, including later component fixes, and support tax only for a tagged test quote.
do $upgrade$
declare definition text; matched text; replacement text;
begin
  definition := pg_get_functiondef('public.checkout_create_card_draft(text,text,jsonb,jsonb)'::regprocedure);
  matched := $old$(p_snapshot->>'subtotalCents')::bigint,0,0,0,0,(p_snapshot->>'totalCents')::bigint$old$;
  replacement := $new$(p_snapshot->>'subtotalCents')::bigint,0,0,0,
    case when jsonb_typeof(p_snapshot #> '{taxQuote,sandbox}') = 'boolean'
      and p_snapshot #>> '{taxQuote,calculationId}' ~ '^taxcalc_[A-Za-z0-9]+$'
      then (p_snapshot->>'taxCents')::bigint else 0 end,
    (p_snapshot->>'totalCents')::bigint$new$;
  if length(definition) - length(replace(definition, matched, '')) <> length(matched) then
    raise exception 'Expected one exact card draft totals expression';
  end if;
  execute replace(definition, matched, replacement);
end $upgrade$;

-- Use the originally frozen snapshot/address, not a new quote on an HTTP retry.
create function public.checkout_read_tax_sandbox_attempt(p_attempt_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'snapshot', o.pricing_snapshot,
    'address', o.shipping_address,
    'name', o.customer_name
  )
  from checkout_private.orders o
  join checkout_private.payment_attempts a on a.order_id = o.id
  where a.id = p_attempt_id
    and jsonb_typeof(o.pricing_snapshot #> '{taxQuote,sandbox}') = 'boolean';
$$;
revoke all on function public.checkout_read_tax_sandbox_attempt(uuid) from public, anon, authenticated;
grant execute on function public.checkout_read_tax_sandbox_attempt(uuid) to service_role;

commit;
