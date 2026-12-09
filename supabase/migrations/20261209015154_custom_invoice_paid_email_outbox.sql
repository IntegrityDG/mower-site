begin;

-- Forward-only post-payment email delivery; no backfill and no payment mutations.
create table checkout_private.custom_invoice_paid_emails (
  request_id uuid not null references checkout_private.custom_invoice_payment_requests(id) on delete restrict,
  audience text not null check (audience in ('owner','customer')),
  status text not null check (status in ('sending','sent','failed','needs_review')),
  first_claimed_at timestamptz not null,
  claimed_at timestamptz not null,
  claim_token uuid not null,
  sent_at timestamptz,
  primary key (request_id, audience)
);
alter table checkout_private.custom_invoice_paid_emails enable row level security;
alter table checkout_private.custom_invoice_paid_emails force row level security;
revoke all on checkout_private.custom_invoice_paid_emails from public, anon, authenticated;
grant select, insert, update on checkout_private.custom_invoice_paid_emails to service_role;

create function public.custom_invoice_claim_paid_email(p_request_id uuid, p_event_id text, p_audience text, p_start_at timestamptz)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  ctx record;
  delivery checkout_private.custom_invoice_paid_emails;
  ts timestamptz := clock_timestamp();
  token uuid := gen_random_uuid();
begin
  if p_audience is null or p_audience not in ('owner','customer') or p_start_at is null or p_start_at > ts then
    return jsonb_build_object('state','skipped');
  end if;
  select i.invoice_number, i.customer_email, r.request_kind, p.amount_cents into ctx
  from checkout_private.custom_invoice_payment_requests r
  join checkout_private.custom_invoices i on i.id=r.invoice_id and i.deleted_at is null
  join checkout_private.custom_invoice_payments p on p.operation_key='stripe:'||r.stripe_invoice_id
     and p.payment_request_id=r.id and p.invoice_id=i.id and p.source='stripe'
     and p.external_payment_id=r.stripe_payment_intent_id and p.amount_cents=r.amount_cents
  join checkout_private.custom_invoice_webhook_receipts w on w.stripe_event_id=p_event_id
     and w.event_type='invoice.paid' and w.status='processed' and w.livemode
     and w.stripe_object_id=r.stripe_invoice_id
  join checkout_private.custom_invoice_events e on e.invoice_id=i.id
     and e.operation_key='stripe-event:'||p_event_id and e.event_type='stripe_payment_recorded'
  where r.id=p_request_id and r.status='paid' and r.paid_at >= p_start_at
    and p.created_at >= p_start_at and w.created_at >= p_start_at;
  if not found then return jsonb_build_object('state','skipped'); end if;

  insert into checkout_private.custom_invoice_paid_emails(request_id,audience,status,first_claimed_at,claimed_at,claim_token)
  values(p_request_id,p_audience,'sending',ts,ts,token)
  on conflict(request_id,audience) do nothing;
  if not found then
    select * into delivery from checkout_private.custom_invoice_paid_emails
      where request_id=p_request_id and audience=p_audience for update;
    if delivery.status in ('sent','needs_review') then return jsonb_build_object('state',delivery.status); end if;
    -- Avoid an ambiguous second email after the provider's 24-hour idempotency window.
    if delivery.first_claimed_at <= ts - interval '20 hours' then
      update checkout_private.custom_invoice_paid_emails set status='needs_review'
        where request_id=p_request_id and audience=p_audience;
      return jsonb_build_object('state','needs_review');
    end if;
    if delivery.status='sending' and delivery.claimed_at > ts - interval '2 minutes' then
      return jsonb_build_object('state','busy');
    end if;
    update checkout_private.custom_invoice_paid_emails set status='sending',claimed_at=ts,claim_token=token
      where request_id=p_request_id and audience=p_audience;
  end if;
  return jsonb_build_object('state','claimed','token',token,'requestId',p_request_id,
    'customerEmail',case when p_audience='customer' then ctx.customer_email else '' end,
    'context',jsonb_build_object('invoiceNumber',ctx.invoice_number,'amountCents',ctx.amount_cents,'requestKind',ctx.request_kind));
end;
$$;

create function public.custom_invoice_finish_paid_email(p_request_id uuid, p_audience text, p_claim_token uuid, p_status text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if p_status is null or p_status not in ('sent','failed') then return false; end if;
  update checkout_private.custom_invoice_paid_emails
    set status=p_status,sent_at=case when p_status='sent' then clock_timestamp() else null end
    where request_id=p_request_id and audience=p_audience and claim_token=p_claim_token and status='sending';
  return found;
end;
$$;
revoke all on function public.custom_invoice_claim_paid_email(uuid,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.custom_invoice_finish_paid_email(uuid,text,uuid,text) from public, anon, authenticated;
grant execute on function public.custom_invoice_claim_paid_email(uuid,text,text,timestamptz) to service_role;
grant execute on function public.custom_invoice_finish_paid_email(uuid,text,uuid,text) to service_role;

commit;
