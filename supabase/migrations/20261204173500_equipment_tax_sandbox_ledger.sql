begin;
create table checkout_private.equipment_tax_sandbox_ledger (
  order_id uuid primary key references checkout_private.orders(id) on delete restrict,
  sale_id text not null unique check (sale_id ~ '^tax_[A-Za-z0-9]+$'),
  reversal_id text unique check (reversal_id ~ '^tax_[A-Za-z0-9]+$'),
  needs_partial_refund_review boolean not null default false
);
alter table checkout_private.equipment_tax_sandbox_ledger enable row level security;
alter table checkout_private.equipment_tax_sandbox_ledger force row level security;
revoke all on checkout_private.equipment_tax_sandbox_ledger from public,anon,authenticated;
grant select,insert,update on checkout_private.equipment_tax_sandbox_ledger to service_role;

create function public.checkout_equipment_tax_sandbox_ledger(
  p_order_id uuid, p_sale_id text default null, p_reversal_id text default null, p_review boolean default false
)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare o checkout_private.orders%rowtype; ledger checkout_private.equipment_tax_sandbox_ledger%rowtype;
begin
  select * into o from checkout_private.orders where id=p_order_id;
  if not found or jsonb_typeof(o.pricing_snapshot #> '{taxQuote,sandbox}') is distinct from 'boolean' or o.tax_cents <= 0 then
    raise exception 'Tax ledger requires a taxable sandbox order';
  end if;
  if p_sale_id is not null then
    if o.paid_at is null then raise exception 'Tax sale requires settled payment'; end if;
    insert into checkout_private.equipment_tax_sandbox_ledger(order_id,sale_id) values(p_order_id,p_sale_id)
    on conflict(order_id) do nothing;
  end if;
  select * into ledger from checkout_private.equipment_tax_sandbox_ledger where order_id=p_order_id for update;
  if not found then
    if p_sale_id is not null or p_reversal_id is not null or p_review then raise exception 'Tax sale not recorded'; end if;
    return '{}'::jsonb;
  end if;
  if p_sale_id is not null and ledger.sale_id <> p_sale_id then raise exception 'Conflicting tax sale'; end if;
  if p_reversal_id is not null then
    if o.refunded_cents <> o.total_cents then raise exception 'Tax reversal requires full refund'; end if;
    if ledger.reversal_id is not null and ledger.reversal_id <> p_reversal_id then raise exception 'Conflicting tax reversal'; end if;
    update checkout_private.equipment_tax_sandbox_ledger set reversal_id=p_reversal_id,needs_partial_refund_review=false where order_id=p_order_id returning * into ledger;
  elsif p_review and ledger.reversal_id is null and o.refunded_cents > 0 and o.refunded_cents < o.total_cents then
    update checkout_private.equipment_tax_sandbox_ledger set needs_partial_refund_review=true where order_id=p_order_id returning * into ledger;
  end if;
  return jsonb_build_object('saleId',ledger.sale_id,'reversalId',ledger.reversal_id,'partialRefundReview',ledger.needs_partial_refund_review);
end $$;
revoke all on function public.checkout_equipment_tax_sandbox_ledger(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.checkout_equipment_tax_sandbox_ledger(uuid,text,text,boolean) to service_role;
commit;
