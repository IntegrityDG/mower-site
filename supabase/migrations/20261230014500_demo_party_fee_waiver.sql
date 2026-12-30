begin;

alter table public.demo_requests drop constraint demo_requests_payment_status_check,
  add constraint demo_requests_payment_status_check check (payment_status in
    ('not_started','checkout_open','paid','partially_refunded','refunded','waived'));

create or replace function public.scheduling_add_demo_party_guest(p_token_hash text,p_full_name text,p_email text,p_phone text)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
declare request_uuid uuid; guest scheduling_private.demo_party_guests;
begin
  select token.request_id into request_uuid
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  join scheduling_private.demo_parties party on party.request_id=request.id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived')
  for update of party;
  if not found then raise exception 'guest_management_unavailable'; end if;
  if exists(select 1 from scheduling_private.demo_parties where request_id=request_uuid and guest_list_locked) then
    raise exception 'guest_list_locked';
  end if;
  if (select count(*) from scheduling_private.demo_party_guests where request_id=request_uuid)>=5 then
    raise exception 'guest_limit_reached';
  end if;
  insert into scheduling_private.demo_party_guests(request_id,full_name,email,normalized_email,phone)
  values(request_uuid,btrim(p_full_name),lower(btrim(p_email)),lower(btrim(p_email)),btrim(p_phone))
  returning * into guest;
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(request_uuid,'guest_added','customer',jsonb_build_object('guestId',guest.id));
  return jsonb_build_object('id',guest.id,'fullName',guest.full_name,'email',guest.email,'phone',guest.phone,
    'checkedInAt',guest.checked_in_at,'checkedOutAt',guest.checked_out_at,
    'qualificationStatus',guest.qualification_status,'qualificationVerifiedAt',guest.qualification_verified_at,
    'followUpConsent',guest.follow_up_consent,'referralIdentifier',guest.referral_identifier);
end
$$;

create or replace function public.scheduling_update_demo_party_guest(p_token_hash text,p_guest_id uuid,p_full_name text,p_email text,p_phone text)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
declare request_uuid uuid; guest scheduling_private.demo_party_guests;
begin
  select token.request_id into request_uuid
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  join scheduling_private.demo_parties party on party.request_id=request.id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived')
  for update of party;
  if not found then raise exception 'guest_management_unavailable'; end if;
  if exists(select 1 from scheduling_private.demo_parties where request_id=request_uuid and guest_list_locked) then
    raise exception 'guest_list_locked';
  end if;
  update scheduling_private.demo_party_guests
  set full_name=btrim(p_full_name),email=lower(btrim(p_email)),normalized_email=lower(btrim(p_email)),
    phone=btrim(p_phone),updated_at=now()
  where id=p_guest_id and request_id=request_uuid
  returning * into guest;
  if not found then raise exception 'guest_not_found'; end if;
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(request_uuid,'guest_updated','customer',jsonb_build_object('guestId',guest.id));
  return jsonb_build_object('id',guest.id,'fullName',guest.full_name,'email',guest.email,'phone',guest.phone,
    'checkedInAt',guest.checked_in_at,'checkedOutAt',guest.checked_out_at,
    'qualificationStatus',guest.qualification_status,'qualificationVerifiedAt',guest.qualification_verified_at,
    'followUpConsent',guest.follow_up_consent,'referralIdentifier',guest.referral_identifier);
end
$$;

create or replace function public.scheduling_delete_demo_party_guest(p_token_hash text,p_guest_id uuid)
returns void
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private,checkout_private
as $$
declare request_uuid uuid;
begin
  select token.request_id into request_uuid
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  join scheduling_private.demo_parties party on party.request_id=request.id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived')
  for update of party;
  if not found then raise exception 'guest_management_unavailable'; end if;
  if exists(select 1 from scheduling_private.demo_parties where request_id=request_uuid and guest_list_locked) then
    raise exception 'guest_list_locked';
  end if;
  if exists(select 1 from checkout_private.referrals where demo_party_guest_id=p_guest_id) then
    raise exception 'guest_has_linked_purchase';
  end if;
  delete from scheduling_private.demo_party_guests
  where id=p_guest_id and request_id=request_uuid and qualification_status='pending';
  if not found then raise exception 'guest_cannot_be_removed'; end if;
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(request_uuid,'guest_removed','customer',jsonb_build_object('guestId',p_guest_id));
end
$$;

create or replace function public.scheduling_admin_update_demo_party_guest(
  p_guest_id uuid,p_action text,p_note text default null,p_follow_up_consent boolean default null
)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
declare guest scheduling_private.demo_party_guests; request_row public.demo_requests; benefits jsonb;
begin
  select * into guest from scheduling_private.demo_party_guests where id=p_guest_id for update;
  if not found then raise exception 'guest_not_found'; end if;
  select * into request_row from public.demo_requests where id=guest.request_id;
  if not found then raise exception 'appointment_not_found'; end if;
  if request_row.appointment_type<>'demo' or request_row.demo_format<>'party'
    or request_row.status<>'approved'
    or request_row.payment_status not in ('paid','partially_refunded','refunded','waived')
  then raise exception 'attendance_unavailable'; end if;
  if p_action='check_in' then
    if now()<request_row.requested_start_at+interval '2 hours' then raise exception 'guest_check_in_not_open'; end if;
    if now()>request_row.requested_end_at-interval '1 hour' then raise exception 'guest_check_in_too_late'; end if;
    if guest.checked_in_at is null then
      update scheduling_private.demo_party_guests set checked_in_at=now(),updated_at=now() where id=p_guest_id returning * into guest;
    end if;
  elsif p_action='check_out' then
    if guest.checked_in_at is null then raise exception 'guest_not_checked_in'; end if;
    if guest.checked_out_at is null then
      update scheduling_private.demo_party_guests set checked_out_at=least(now(),request_row.requested_end_at),updated_at=now() where id=p_guest_id returning * into guest;
    end if;
  elsif p_action='qualify' then
    if guest.checked_in_at is null
      or now()<guest.checked_in_at+interval '1 hour'
      or (guest.checked_out_at is not null and guest.checked_out_at<guest.checked_in_at+interval '1 hour')
    then
      raise exception 'one_hour_requirement_not_met';
    end if;
    update scheduling_private.demo_party_guests set qualification_status='qualifying',
      qualification_verified_at=now(),qualification_note=nullif(btrim(p_note),''),updated_at=now()
    where id=p_guest_id returning * into guest;
  elsif p_action='not_qualifying' then
    if guest.qualification_status='qualifying' and exists(
      select 1 from checkout_private.referrals where demo_party_guest_id=guest.id
    ) then raise exception 'guest_has_linked_referral'; end if;
    update scheduling_private.demo_party_guests set qualification_status='not_qualifying',
      qualification_verified_at=now(),qualification_note=nullif(btrim(p_note),''),updated_at=now()
    where id=p_guest_id returning * into guest;
  elsif p_action='consent' then
    if p_follow_up_consent is null then raise exception 'consent_value_required'; end if;
    update scheduling_private.demo_party_guests set follow_up_consent=p_follow_up_consent,
      follow_up_consent_recorded_at=now(),updated_at=now()
    where id=p_guest_id returning * into guest;
  else raise exception 'invalid_attendance_action'; end if;
  benefits:=scheduling_private.recalculate_demo_party_benefits(guest.request_id);
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(guest.request_id,'guest_'||p_action,'admin',jsonb_build_object('guestId',guest.id));
  return jsonb_build_object('guestId',guest.id,'benefits',benefits);
end
$$;

create or replace function public.scheduling_reserve_demo_party_benefit(
  p_token_hash text,p_order_reference text,p_benefit_type text,p_application text
)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private,checkout_private
as $$
declare
  request_uuid uuid;
  host_email text;
  benefit scheduling_private.demo_party_benefit_ledger;
  order_row checkout_private.orders;
  redemption scheduling_private.demo_party_benefit_redemptions;
  remaining_cents integer;
  redemption_cents integer;
begin
  select token.request_id,lower(btrim(request.customer_email)) into request_uuid,host_email
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived');
  if not found then raise exception 'portal_unavailable'; end if;
  if p_benefit_type<>'base_machine_discount' then raise exception 'invalid_benefit_type'; end if;
  if p_application<>'machine' then raise exception 'invalid_benefit_application'; end if;
  select * into benefit from scheduling_private.demo_party_benefit_ledger
  where request_id=request_uuid and benefit_type=p_benefit_type and source_key='party' for update;
  if not found or benefit.state not in ('earned','partially_consumed') then raise exception 'benefit_unavailable'; end if;
  remaining_cents:=benefit.earned_cents-benefit.consumed_cents-coalesce((
    select sum(r.amount_cents) from scheduling_private.demo_party_benefit_redemptions r
    where r.request_id=request_uuid and r.benefit_type=p_benefit_type and r.state='reserved'
  ),0);
  select * into order_row from checkout_private.orders where public_reference=p_order_reference for update;
  if not found or order_row.payment_status<>'unpaid' or order_row.order_status<>'checkout_pending' then raise exception 'order_unavailable'; end if;
  if lower(btrim(coalesce(order_row.customer_email,'')))<>host_email then raise exception 'order_customer_mismatch'; end if;
  select * into redemption from scheduling_private.demo_party_benefit_redemptions
  where order_id=order_row.id and benefit_type=p_benefit_type for update;
  if found then
    if redemption.request_id=request_uuid and redemption.application=p_application and redemption.state='reserved' then
      return jsonb_build_object('redemptionId',redemption.id,'orderId',order_row.id,
        'amountCents',redemption.amount_cents,'application',redemption.application,'state','reserved');
    end if;
    raise exception 'benefit_order_already_linked';
  end if;
  if remaining_cents<=0 then raise exception 'benefit_consumed'; end if;
  if coalesce(order_row.pricing_snapshot->>'purchaseMode','')='accessories' then raise exception 'benefit_order_type_mismatch'; end if;
  if order_row.discount_cents>0 then raise exception 'machine_discount_non_stacking'; end if;
  if order_row.subtotal_cents<=0 then raise exception 'order_has_no_eligible_value'; end if;
  redemption_cents:=least(remaining_cents,order_row.subtotal_cents::integer);
  if redemption_cents<=0 then raise exception 'order_has_no_eligible_value'; end if;
  insert into scheduling_private.demo_party_benefit_redemptions
    (request_id,benefit_type,application,amount_cents,order_id)
  values(request_uuid,p_benefit_type,p_application,redemption_cents,order_row.id)
  returning * into redemption;
  insert into scheduling_private.demo_party_benefit_events
    (request_id,benefit_type,event_type,amount_cents,balance_after_cents,source,linked_order_id)
  values(request_uuid,p_benefit_type,'reserved',redemption.amount_cents,
    remaining_cents-redemption.amount_cents,'secure_portal',order_row.id);
  return jsonb_build_object('redemptionId',redemption.id,'orderId',order_row.id,
    'amountCents',redemption.amount_cents,'application',redemption.application);
end
$$;

create or replace function public.scheduling_prepare_demo_party_benefit_checkout(
  p_token_hash text,p_order_reference text
)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private,checkout_private
as $$
declare
  request_uuid uuid;
  host_email text;
  order_row checkout_private.orders;
  attempt checkout_private.payment_attempts;
  customer checkout_private.customers;
  primary_item checkout_private.order_items;
  base_reserved integer;
  reserved_application text;
  msrp_cents integer;
  linked_attempt_id uuid;
  stored_url text;
  stored_expires_at timestamptz;
  pricing_applied boolean;
begin
  select token.request_id,lower(btrim(request.customer_email)) into request_uuid,host_email
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived');
  if not found then raise exception 'portal_unavailable'; end if;
  select * into order_row from checkout_private.orders where public_reference=p_order_reference for update;
  if not found or order_row.payment_status<>'unpaid' or order_row.order_status<>'checkout_pending' then raise exception 'order_unavailable'; end if;
  if lower(btrim(coalesce(order_row.customer_email,'')))<>host_email then raise exception 'order_customer_mismatch'; end if;
  if order_row.payment_method_choice<>'card' or order_row.pricing_snapshot->>'paymentMethod'<>'card' then raise exception 'benefit_checkout_requires_card'; end if;
  if order_row.currency<>'usd' then raise exception 'benefit_checkout_requires_usd'; end if;
  select * into customer from checkout_private.customers where id=order_row.customer_id;
  select coalesce(sum(amount_cents),0),min(application)
  into base_reserved,reserved_application
  from scheduling_private.demo_party_benefit_redemptions
  where request_id=request_uuid and order_id=order_row.id and benefit_type='base_machine_discount' and state='reserved';
  if base_reserved<=0 then raise exception 'no_reserved_benefit'; end if;
  if exists(
    select 1 from scheduling_private.demo_party_benefit_redemptions redemption
    where redemption.request_id=request_uuid and redemption.order_id=order_row.id
      and redemption.state='reserved' and redemption.application<>reserved_application
  ) then raise exception 'mixed_benefit_application'; end if;
  select checkout_attempt_id,checkout_url,checkout_expires_at
  into linked_attempt_id,stored_url,stored_expires_at
  from scheduling_private.demo_party_benefit_redemptions
  where request_id=request_uuid and order_id=order_row.id and state='reserved' and checkout_attempt_id is not null
  order by updated_at desc limit 1;
  pricing_applied:=order_row.pricing_snapshot->'safeMetadata'->>'phase'='demo-party-v1'
    and order_row.pricing_snapshot->'safeMetadata'->>'appointmentId'=request_uuid::text;
  if linked_attempt_id is not null then
    select * into attempt from checkout_private.payment_attempts where id=linked_attempt_id and order_id=order_row.id;
    if found and attempt.attempt_status in ('creating','open') then
      if stored_url is not null and stored_expires_at>now()+interval '1 minute' then
        return jsonb_build_object('state','resume','checkoutUrl',stored_url,'orderId',order_row.id,
          'attemptId',attempt.id,'pricingApplied',pricing_applied);
      end if;
      return jsonb_build_object('state','create','orderId',order_row.id,'publicReference',order_row.public_reference,
        'attemptId',attempt.id,'attemptCreatedAt',attempt.created_at,'stripeIdempotencyKey',attempt.idempotency_key,
        'customerEmail',order_row.customer_email,'snapshot',order_row.pricing_snapshot,
        'benefitCents',order_row.discount_cents,'pricingApplied',pricing_applied);
    end if;
  end if;
  select * into attempt from checkout_private.payment_attempts
  where order_id=order_row.id and attempt_status in ('creating','open')
  order by attempt_number desc limit 1 for update;
  if order_row.pricing_snapshot->>'purchaseMode'='accessories' or reserved_application<>'machine' then raise exception 'benefit_order_type_mismatch'; end if;
  select * into primary_item from checkout_private.order_items
  where order_id=order_row.id and item_type in ('product','variant','package') and not included_in_package_price
  order by created_at limit 1;
  if not found or primary_item.quantity<>1 then raise exception 'eligible_machine_not_found'; end if;
  if primary_item.item_type='product' then
    select display_msrp_price_cents into msrp_cents from public.catalog_products where id=primary_item.product_id;
  elsif primary_item.item_type='variant' then
    select display_msrp_price_cents into msrp_cents from public.catalog_product_variants where id=primary_item.variant_id;
  else
    select display_msrp_price_cents into msrp_cents from public.catalog_packages where id=primary_item.package_id;
  end if;
  if msrp_cents is null or msrp_cents<=0 then raise exception 'authoritative_msrp_unavailable'; end if;
  return jsonb_build_object('state','prepare','appointmentId',request_uuid,'orderId',order_row.id,
    'publicReference',order_row.public_reference,'updatedAt',order_row.updated_at,
    'snapshot',order_row.pricing_snapshot,'baseReservedCents',base_reserved,
    'application',reserved_application,'regularMachineMsrpCents',msrp_cents,
    'machineOrderItemId',primary_item.id,'machineSourceId',coalesce(primary_item.product_id,primary_item.variant_id,primary_item.package_id),
    'activeAttemptId',attempt.id,'activeSessionId',attempt.stripe_checkout_session_id,
    'pricingApplied',pricing_applied,'customerEmail',order_row.customer_email);
end
$$;

create or replace function public.scheduling_release_demo_party_order_reservations(
  p_token_hash text,p_order_reference text
)
returns void
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private,checkout_private
as $$
declare request_uuid uuid; host_email text; order_uuid uuid; redemption record; benefit scheduling_private.demo_party_benefit_ledger;
begin
  select token.request_id,lower(btrim(request.customer_email)) into request_uuid,host_email
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived');
  if not found then raise exception 'portal_unavailable'; end if;
  select id into order_uuid from checkout_private.orders where public_reference=p_order_reference and payment_status='unpaid'
    and lower(btrim(coalesce(customer_email,'')))=host_email for update;
  if not found then raise exception 'order_unavailable'; end if;
  for redemption in select * from scheduling_private.demo_party_benefit_redemptions
    where request_id=request_uuid and order_id=order_uuid and state='reserved' and checkout_attempt_id is null for update
  loop
    update scheduling_private.demo_party_benefit_redemptions set state='released',released_at=now(),updated_at=now() where id=redemption.id;
    select * into benefit from scheduling_private.demo_party_benefit_ledger
    where request_id=request_uuid and benefit_type=redemption.benefit_type and source_key='party' for update;
    insert into scheduling_private.demo_party_benefit_events(request_id,benefit_type,event_type,amount_cents,balance_after_cents,source,linked_order_id)
    values(request_uuid,redemption.benefit_type,'released',redemption.amount_cents,
      benefit.earned_cents-benefit.consumed_cents,'existing_price_wins',order_uuid);
  end loop;
end
$$;

create or replace function public.scheduling_apply_demo_party_benefit_checkout(
  p_token_hash text,p_order_reference text,p_expected_updated_at timestamptz,p_snapshot jsonb,
  p_subtotal_cents integer,p_discount_cents integer,p_total_cents integer,
  p_machine_order_item_id uuid,p_machine_unit_cents integer,p_old_attempt_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private,checkout_private
as $$
declare
  request_uuid uuid;
  host_email text;
  order_row checkout_private.orders;
  primary_item checkout_private.order_items;
  old_attempt checkout_private.payment_attempts;
  new_attempt checkout_private.payment_attempts;
  next_attempt integer;
  base_reserved integer;
  reserved_application text;
  expected_discount integer;
  expected_subtotal integer;
  msrp_cents integer;
  snapshot_sum bigint;
  pricing_applied boolean;
begin
  select token.request_id,lower(btrim(request.customer_email)) into request_uuid,host_email
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  where token.token_hash=p_token_hash and token.revoked_at is null
    and request.status='approved' and request.payment_status in ('paid','partially_refunded','refunded','waived');
  if not found then raise exception 'portal_unavailable'; end if;
  select * into order_row from checkout_private.orders where public_reference=p_order_reference for update;
  if not found or order_row.payment_status<>'unpaid' or order_row.order_status<>'checkout_pending'
    or order_row.payment_method_choice<>'card' then raise exception 'order_unavailable'; end if;
  if lower(btrim(coalesce(order_row.customer_email,'')))<>host_email then raise exception 'order_customer_mismatch'; end if;
  if order_row.updated_at is distinct from p_expected_updated_at then raise exception 'stale_benefit_order'; end if;
  perform 1 from scheduling_private.demo_party_benefit_redemptions
  where request_id=request_uuid and order_id=order_row.id and state='reserved' for update;
  select coalesce(sum(amount_cents),0),min(application)
  into base_reserved,reserved_application
  from scheduling_private.demo_party_benefit_redemptions
  where request_id=request_uuid and order_id=order_row.id and benefit_type='base_machine_discount' and state='reserved';
  if base_reserved<=0 then raise exception 'no_reserved_benefit'; end if;
  pricing_applied:=order_row.pricing_snapshot->'safeMetadata'->>'phase'='demo-party-v1'
    and order_row.pricing_snapshot->'safeMetadata'->>'appointmentId'=request_uuid::text;
  if pricing_applied then
    expected_subtotal:=order_row.subtotal_cents::integer;
    expected_discount:=order_row.discount_cents::integer;
    if p_snapshot is distinct from order_row.pricing_snapshot then raise exception 'benefit_snapshot_mismatch'; end if;
  else
    if order_row.pricing_snapshot->>'purchaseMode'='accessories' or reserved_application<>'machine' or base_reserved<=0 or order_row.discount_cents<>0 then raise exception 'machine_discount_non_stacking'; end if;
    select * into primary_item from checkout_private.order_items where id=p_machine_order_item_id and order_id=order_row.id for update;
    if not found or primary_item.item_type not in ('product','variant','package') or primary_item.quantity<>1 then raise exception 'eligible_machine_not_found'; end if;
    if primary_item.item_type='product' then select display_msrp_price_cents into msrp_cents from public.catalog_products where id=primary_item.product_id;
    elsif primary_item.item_type='variant' then select display_msrp_price_cents into msrp_cents from public.catalog_product_variants where id=primary_item.variant_id;
    else select display_msrp_price_cents into msrp_cents from public.catalog_packages where id=primary_item.package_id; end if;
    if msrp_cents is null or p_machine_unit_cents is distinct from msrp_cents then raise exception 'authoritative_msrp_mismatch'; end if;
    expected_discount:=base_reserved;
    if expected_discount>msrp_cents then raise exception 'benefit_exceeds_machine_msrp'; end if;
    if primary_item.extended_amount_cents<=msrp_cents-expected_discount then raise exception 'existing_price_wins'; end if;
    expected_subtotal:=order_row.subtotal_cents::integer-primary_item.extended_amount_cents::integer+msrp_cents;
  end if;
  if p_subtotal_cents<>expected_subtotal or p_discount_cents<>expected_discount
    or p_total_cents<>p_subtotal_cents-p_discount_cents or p_total_cents<0
    or (p_snapshot->>'subtotalCents')::integer<>p_subtotal_cents
    or (p_snapshot->>'discountCents')::integer<>p_discount_cents
    or (p_snapshot->>'totalCents')::integer<>p_total_cents
    or p_snapshot->>'purchaseMode' is distinct from order_row.pricing_snapshot->>'purchaseMode'
    or p_snapshot->'product' is distinct from order_row.pricing_snapshot->'product'
    or p_snapshot->'safeMetadata'->>'appointmentId' is distinct from request_uuid::text
  then raise exception 'invalid_benefit_pricing'; end if;
  select coalesce(sum((line->>'extendedAmountCents')::bigint),0) into snapshot_sum
  from jsonb_array_elements(p_snapshot->'chargeableItems') line
  where coalesce((line->>'includedInPackagePrice')::boolean,false)=false;
  if snapshot_sum<>p_subtotal_cents then raise exception 'invalid_benefit_line_total'; end if;
  if p_old_attempt_id is not null then
    select * into old_attempt from checkout_private.payment_attempts where id=p_old_attempt_id and order_id=order_row.id for update;
    if not found or old_attempt.attempt_status in ('succeeded','processing','completed') then raise exception 'old_checkout_cannot_be_replaced'; end if;
    update checkout_private.payment_attempts set attempt_status='expired',stripe_session_status='expired',updated_at=now() where id=old_attempt.id;
  elsif exists(select 1 from checkout_private.payment_attempts where order_id=order_row.id and attempt_status in ('creating','open')) then
    raise exception 'active_checkout_must_be_replaced';
  end if;
  if not pricing_applied then
    update checkout_private.orders set subtotal_cents=p_subtotal_cents,discount_cents=p_discount_cents,
      total_cents=p_total_cents,pricing_snapshot=p_snapshot,updated_at=now() where id=order_row.id;
    if p_machine_order_item_id is not null then
      update checkout_private.order_items set unit_amount_cents=p_machine_unit_cents,extended_amount_cents=p_machine_unit_cents,
        metadata_snapshot=metadata_snapshot||jsonb_build_object('demoPartyMsrpRoute',true,'appointmentId',request_uuid)
      where id=p_machine_order_item_id and order_id=order_row.id;
    end if;
  end if;
  select coalesce(max(attempt_number),0)+1 into next_attempt from checkout_private.payment_attempts where order_id=order_row.id;
  insert into checkout_private.payment_attempts(order_id,attempt_number,payment_method,idempotency_key,request_fingerprint,expected_amount_cents,expected_currency)
  values(order_row.id,next_attempt,'card','demo-party-benefit-'||order_row.id::text||'-'||next_attempt,
    md5(p_snapshot::text||request_uuid::text),p_total_cents,'usd') returning * into new_attempt;
  update scheduling_private.demo_party_benefit_redemptions set checkout_attempt_id=new_attempt.id,
    stripe_checkout_session_id=null,checkout_url=null,checkout_expires_at=null,updated_at=now()
  where request_id=request_uuid and order_id=order_row.id and state='reserved';
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(request_uuid,'benefit_checkout_priced','customer',jsonb_build_object('orderId',order_row.id,'attemptId',new_attempt.id,'benefitCents',p_discount_cents));
  return jsonb_build_object('state','create','orderId',order_row.id,'publicReference',order_row.public_reference,
    'attemptId',new_attempt.id,'attemptCreatedAt',new_attempt.created_at,'stripeIdempotencyKey',new_attempt.idempotency_key,
    'customerEmail',order_row.customer_email,'snapshot',p_snapshot,'benefitCents',p_discount_cents,'pricingApplied',true);
end
$$;

create or replace function public.scheduling_link_demo_party_referral(
  p_guest_id uuid,p_order_reference text,p_reward jsonb
)
returns uuid
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private,checkout_private
as $$
declare guest scheduling_private.demo_party_guests; request_row public.demo_requests; order_row checkout_private.orders; referral_id uuid; tier_one_reward bigint;
begin
  select * into guest from scheduling_private.demo_party_guests where id=p_guest_id for update;
  if not found or guest.qualification_status<>'qualifying' then raise exception 'qualifying_guest_not_found'; end if;
  if not exists(
    select 1 from (
      select id from scheduling_private.demo_party_guests
      where request_id=guest.request_id and qualification_status='qualifying'
      order by qualification_verified_at,id
      limit 5
    ) qualifying_cap where qualifying_cap.id=guest.id
  ) then raise exception 'guest_outside_qualifying_cap'; end if;
  select * into request_row from public.demo_requests where id=guest.request_id for update;
  if request_row.appointment_type<>'demo' or request_row.demo_format<>'party'
    or request_row.status<>'approved'
    or request_row.payment_status not in ('paid','partially_refunded','refunded','waived')
  then raise exception 'demo_party_referral_unavailable'; end if;
  select * into order_row from checkout_private.orders where public_reference=p_order_reference for update;
  if not found or order_row.payment_status<>'paid' or order_row.paid_at is null then raise exception 'paid_order_not_found'; end if;
  if lower(btrim(coalesce(order_row.customer_email,'')))<>guest.normalized_email then
    raise exception 'referral_guest_order_mismatch';
  end if;
  if coalesce(order_row.pricing_snapshot->>'purchaseMode','')='accessories' then raise exception 'accessory_order_not_referral_eligible'; end if;
  if order_row.paid_at<request_row.requested_start_at or order_row.paid_at>request_row.requested_start_at+interval '14 days' then raise exception 'outside_direct_purchase_window'; end if;
  if p_reward->>'product_id' is distinct from order_row.pricing_snapshot->'product'->>'id'
    or p_reward->>'product_slug_snapshot' is distinct from order_row.pricing_snapshot->'product'->>'slug'
    or p_reward->>'product_name_snapshot' is distinct from order_row.pricing_snapshot->'product'->>'name'
  then raise exception 'referral_reward_product_mismatch'; end if;
  tier_one_reward:=nullif(p_reward->>'tier_one_reward_cents','')::bigint;
  if tier_one_reward is null or not (
    (lower(order_row.pricing_snapshot->'product'->>'slug') like 'lymow%' and p_reward->>'qualifying_brand'='Lymow' and tier_one_reward=5000)
    or (lower(order_row.pricing_snapshot->'product'->>'slug') like 'yarbo%' and p_reward->>'qualifying_brand'='Yarbo' and tier_one_reward=10000)
    or (lower(order_row.pricing_snapshot->'product'->>'slug') like 'pandag%' and p_reward->>'qualifying_brand'='Pandag' and tier_one_reward=75000)
  ) then raise exception 'invalid_demo_party_tier_one_reward'; end if;
  insert into checkout_private.referrals(
    order_id,referrer_name,referrer_email,normalized_referrer_email,qualifying_brand,product_id,
    product_slug_snapshot,product_name_snapshot,base_reward_cents,higher_tier_reward_cents,
    schedule_version,status,purchase_date,return_period_ends_at,
    demo_party_request_id,demo_party_guest_id,demo_party_purchase_window_ends_at
  ) values(
    order_row.id,request_row.customer_name,lower(request_row.customer_email),lower(btrim(request_row.customer_email)),
    p_reward->>'qualifying_brand',(p_reward->>'product_id')::uuid,
    p_reward->>'product_slug_snapshot',p_reward->>'product_name_snapshot',
    tier_one_reward,tier_one_reward,
    p_reward->>'schedule_version','pending',order_row.paid_at,order_row.paid_at+interval '30 days',
    guest.request_id,guest.id,request_row.requested_start_at+interval '14 days'
  ) returning id into referral_id;
  insert into scheduling_private.demo_party_benefit_ledger
    (request_id,benefit_type,source_key,earned_cents,consumed_cents,state,linked_order_id)
  values(guest.request_id,'referral_reward','guest:'||guest.id::text,0,0,'pending',order_row.id);
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(guest.request_id,'direct_referral_linked','admin',jsonb_build_object('guestId',guest.id,'orderId',order_row.id,'referralId',referral_id,'purchaseWindowDays',14,'returnPeriodDays',30,'rewardTier',1,'rewardCents',tier_one_reward));
  return referral_id;
end
$$;

create or replace function scheduling_private.recalculate_demo_party_benefits(p_request_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
declare
  qualifying_count integer;
  fee_refund integer;
  base_discount integer;
  benefit record;
  existing scheduling_private.demo_party_benefit_ledger;
  had_existing boolean;
  next_state text;
begin
  perform 1 from scheduling_private.demo_parties where request_id=p_request_id for update;
  if not found then raise exception 'demo_party_not_found'; end if;

  select least(5,count(*))::integer into qualifying_count
  from scheduling_private.demo_party_guests
  where request_id=p_request_id and qualification_status='qualifying';

  fee_refund:=case when exists (
    select 1 from public.demo_requests where id=p_request_id and payment_status='waived'
  ) then 0 else qualifying_count*2000 end;
  base_discount:=qualifying_count*2000;

  for benefit in
    select * from (values
      ('demo_fee_refund'::text,fee_refund),
      ('base_machine_discount'::text,base_discount)
    ) as calculated(benefit_type,earned_cents)
  loop
    select * into existing
    from scheduling_private.demo_party_benefit_ledger
    where request_id=p_request_id and benefit_type=benefit.benefit_type and source_key='party'
    for update;
    had_existing:=found;
    if had_existing and existing.consumed_cents+coalesce((
      select sum(redemption.amount_cents)
      from scheduling_private.demo_party_benefit_redemptions redemption
      where redemption.request_id=p_request_id
        and redemption.benefit_type=benefit.benefit_type
        and redemption.state='reserved'
    ),0)>benefit.earned_cents then
      raise exception 'consumed_benefit_conflict';
    end if;
    next_state:=case
      when benefit.earned_cents=0 then 'pending'
      when coalesce(existing.consumed_cents,0)=0 then 'earned'
      when coalesce(existing.consumed_cents,0)<benefit.earned_cents then 'partially_consumed'
      else 'consumed'
    end;
    insert into scheduling_private.demo_party_benefit_ledger
      (request_id,benefit_type,source_key,earned_cents,consumed_cents,state)
    values
      (p_request_id,benefit.benefit_type,'party',benefit.earned_cents,0,next_state)
    on conflict(request_id,benefit_type,source_key) do update set
      earned_cents=excluded.earned_cents,
      state=next_state,
      updated_at=now();
    if not had_existing or existing.earned_cents is distinct from benefit.earned_cents then
      insert into scheduling_private.demo_party_benefit_events
        (request_id,benefit_type,event_type,amount_cents,balance_after_cents,source,metadata)
      values
        (p_request_id,benefit.benefit_type,'calculated',benefit.earned_cents,
         benefit.earned_cents-coalesce(existing.consumed_cents,0),'verified_attendance',
         jsonb_build_object('qualifyingGuests',qualifying_count,'calculationVersion','demo-party-benefits-v1'));
    end if;
  end loop;

  return jsonb_build_object(
    'qualifyingGuests',qualifying_count,
    'feeRefundCents',fee_refund,
    'baseMachineDiscountCents',base_discount,
    'maximumMachineDiscountCents',base_discount
  );
end
$$;

create or replace function public.scheduling_prepare_demo_checkout(p_token_hash text)
returns jsonb
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
declare request_row public.demo_requests; payment scheduling_private.demo_payments; generation_key uuid;
begin
  select request.* into request_row
  from scheduling_private.appointment_portal_tokens token
  join public.demo_requests request on request.id=token.request_id
  where token.token_hash=p_token_hash and token.revoked_at is null
  for update of request;
  if not found or request_row.status<>'approved' then raise exception 'payment_not_approved'; end if;
  if request_row.payment_status='waived' then raise exception 'demo_fee_waived'; end if;
  insert into scheduling_private.demo_payments(request_id) values(request_row.id) on conflict(request_id) do nothing;
  select * into payment from scheduling_private.demo_payments where request_id=request_row.id for update;
  if payment.status in ('paid','partially_refunded','refunded') then
    return jsonb_build_object('state','paid','requestId',request_row.id,'amountCents',payment.amount_cents);
  end if;
  if payment.status='checkout_open' and payment.stripe_checkout_expires_at>now()+interval '1 minute' and payment.stripe_checkout_url is not null then
    return jsonb_build_object('state','resume','requestId',request_row.id,'amountCents',payment.amount_cents,
      'checkoutUrl',payment.stripe_checkout_url,'sessionId',payment.stripe_checkout_session_id);
  end if;
  if payment.status='creating' and payment.checkout_generation_started_at>now()-interval '10 minutes' then
    return jsonb_build_object('state','create','requestId',request_row.id,'amountCents',payment.amount_cents,
      'generationKey',payment.checkout_generation_key,'customerEmail',request_row.customer_email);
  end if;
  generation_key:=gen_random_uuid();
  update scheduling_private.demo_payments set status='creating',checkout_generation_key=generation_key,
    checkout_generation_started_at=now(),stripe_checkout_session_id=null,stripe_checkout_url=null,
    stripe_checkout_expires_at=null,updated_at=now() where id=payment.id;
  return jsonb_build_object('state','create','requestId',request_row.id,'amountCents',payment.amount_cents,
    'generationKey',generation_key,'customerEmail',request_row.customer_email);
end
$$;

create or replace function public.scheduling_set_portal_token(p_request_id uuid,p_token_hash text)
returns void
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
begin
  if p_token_hash!~'^[0-9a-f]{64}$' then raise exception 'invalid_token_hash'; end if;
  perform 1 from public.demo_requests where id=p_request_id and status='approved' for update;
  if not found then raise exception 'portal_unavailable'; end if;
  insert into scheduling_private.demo_payments(request_id)
  select id from public.demo_requests where id=p_request_id and payment_status<>'waived'
  on conflict(request_id) do nothing;
  insert into scheduling_private.appointment_portal_tokens(request_id,token_hash)
  values(p_request_id,p_token_hash)
  on conflict(request_id) do update set token_hash=excluded.token_hash,revoked_at=null,
    regenerated_at=now(),updated_at=now();
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type)
  values(p_request_id,'portal_token_issued','system');
end
$$;

create or replace function public.scheduling_transition_appointment(p_request_id uuid,p_action text,p_message text default null)
returns text
language plpgsql
security invoker
set search_path=pg_catalog,public,scheduling_private
as $$
declare current_status text; current_format text; current_payment text;
begin
  select status,demo_format,payment_status into current_status,current_format,current_payment from public.demo_requests where id=p_request_id for update;
  if not found then raise exception 'request_not_found'; end if;
  if p_action='approve_waived' then
    if current_format<>'party' then raise exception 'waiver_requires_demo_party'; end if;
    if current_status='approved' and current_payment='waived' then return 'unchanged'; end if;
    if current_status<>'pending' or current_payment<>'not_started' or exists(
      select 1 from scheduling_private.demo_payments where request_id=p_request_id
    ) then raise exception 'invalid_transition'; end if;
    update public.demo_requests set status='approved',approved_at=now(),denied_at=null,
      cancelled_at=null,admin_message=null,information_requested_at=null,payment_status='waived',updated_at=now()
    where id=p_request_id;
  elsif p_action='approve' then
    if current_status='approved' then return 'unchanged'; end if;
    if current_status<>'pending' then raise exception 'invalid_transition'; end if;
    update public.demo_requests set status='approved',approved_at=now(),denied_at=null,
      cancelled_at=null,admin_message=null,information_requested_at=null,payment_status='not_started',updated_at=now()
    where id=p_request_id;
    insert into scheduling_private.demo_payments(request_id) values(p_request_id) on conflict(request_id) do nothing;
  elsif p_action='request_info' then
    if current_status<>'pending' or nullif(btrim(p_message),'') is null then raise exception 'invalid_transition'; end if;
    if exists(select 1 from public.demo_requests where id=p_request_id and admin_message=btrim(p_message) and information_requested_at is not null) then return 'unchanged'; end if;
    update public.demo_requests set admin_message=left(btrim(p_message),2000),information_requested_at=now(),updated_at=now()
    where id=p_request_id;
  elsif p_action='deny' then
    if current_status='denied' then return 'unchanged'; end if;
    if current_status<>'pending' or nullif(btrim(p_message),'') is null then raise exception 'invalid_transition'; end if;
    update public.demo_requests set status='denied',denied_at=now(),approved_at=null,cancelled_at=null,
      admin_message=left(btrim(p_message),2000),updated_at=now() where id=p_request_id;
  elsif p_action='cancel' then
    if current_status='cancelled' then return 'unchanged'; end if;
    if current_status<>'approved' then raise exception 'invalid_transition'; end if;
    update public.demo_requests set status='cancelled',cancelled_at=now(),approved_at=null,updated_at=now()
    where id=p_request_id;
  else raise exception 'invalid_action'; end if;
  insert into scheduling_private.appointment_audit_events(request_id,event_type,actor_type,metadata)
  values(p_request_id,'request_'||p_action,'admin',jsonb_build_object('messageProvided',p_message is not null));
  return 'changed';
end
$$;

commit;
