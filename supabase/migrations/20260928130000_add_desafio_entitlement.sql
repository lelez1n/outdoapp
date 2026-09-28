alter table public.customer_access
  add column if not exists challenge_active boolean not null default false,
  add column if not exists challenge_product_id text;

alter table public.lastlink_products
  drop constraint if exists lastlink_products_entitlement_check;
alter table public.lastlink_products
  add constraint lastlink_products_entitlement_check
  check (entitlement = any (array['app'::text, 'finance_ai'::text, 'challenge'::text]));

alter table public.purchase_entitlements
  drop constraint if exists purchase_entitlements_entitlement_check;
alter table public.purchase_entitlements
  add constraint purchase_entitlements_entitlement_check
  check (entitlement = any (array['app'::text, 'finance_ai'::text, 'challenge'::text]));

insert into public.lastlink_products(lastlink_product_id, name, entitlement, active)
values ('f2cc9b33-7b46-4925-a89d-583067db8c91', 'Desafio Outdo (Raízes da Fé)', 'challenge', true)
on conflict(lastlink_product_id) do update set
  name = excluded.name,
  entitlement = excluded.entitlement,
  active = true,
  updated_at = now();

create or replace function public.recompute_customer_access(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  normalized text := lower(trim(p_email));
  app_ok boolean;
  finance_ok boolean;
  challenge_ok boolean;
  app_product text;
  finance_product text;
  challenge_product text;
begin
  select
    exists(select 1 from public.purchase_entitlements where email = normalized and entitlement = 'app' and active),
    exists(select 1 from public.purchase_entitlements where email = normalized and entitlement = 'finance_ai' and active),
    exists(select 1 from public.purchase_entitlements where email = normalized and entitlement = 'challenge' and active),
    (select product_id from public.purchase_entitlements where email = normalized and entitlement = 'app' and active order by granted_at desc limit 1),
    (select product_id from public.purchase_entitlements where email = normalized and entitlement = 'finance_ai' and active order by granted_at desc limit 1),
    (select product_id from public.purchase_entitlements where email = normalized and entitlement = 'challenge' and active order by granted_at desc limit 1)
  into app_ok, finance_ok, challenge_ok, app_product, finance_product, challenge_product;

  insert into public.customer_access(
    email,
    app_active,
    finance_ai_active,
    challenge_active,
    main_product_id,
    finance_product_id,
    challenge_product_id
  )
  values(
    normalized,
    app_ok,
    finance_ok,
    challenge_ok,
    app_product,
    finance_product,
    challenge_product
  )
  on conflict(email) do update set
    app_active = excluded.app_active,
    finance_ai_active = excluded.finance_ai_active,
    challenge_active = excluded.challenge_active,
    main_product_id = excluded.main_product_id,
    finance_product_id = excluded.finance_product_id,
    challenge_product_id = excluded.challenge_product_id,
    updated_at = now();
end;
$function$;

create or replace function public.current_entitlements()
returns jsonb
language plpgsql
stable
set search_path = public
as $function$
declare
  normalized text := lower(trim(coalesce(auth.jwt()->>'email','')));
  row public.customer_access%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object(
      'authenticated', false,
      'app', false,
      'finance_ai', false,
      'challenge', false
    );
  end if;

  select * into row from public.customer_access where email = normalized;
  return jsonb_build_object(
    'authenticated', true,
    'app', coalesce(row.app_active, false),
    'finance_ai', coalesce(row.finance_ai_active, false),
    'challenge', coalesce(row.challenge_active, false)
  );
end;
$function$;

create or replace function public.process_lastlink_webhook(p_secret text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $function$
declare
  expected_hash text;
  v_event_id text;
  v_event_type text;
  v_event_lower text;
  v_is_test boolean;
  v_buyer_email text;
  v_purchase_id text;
  v_has_purchase_reference boolean;
  v_product jsonb;
  v_product_id text;
  v_mapped_entitlement text;
  v_grant_event boolean;
  v_revoke_event boolean;
  v_recognized_products integer := 0;
  v_product_objects integer := 0;
begin
  select secret_hash into expected_hash from public.integration_secrets where name = 'lastlink_webhook';
  if expected_hash is null or encode(digest(coalesce(p_secret,''), 'sha256'), 'hex') <> expected_hash then
    raise exception 'unauthorized' using errcode = '42501';
  end if;

  v_event_id := coalesce(p_payload->>'Id','');
  v_event_type := coalesce(p_payload->>'Event','');
  v_event_lower := lower(v_event_type);
  v_is_test := coalesce((p_payload->>'IsTest')::boolean, false);
  v_buyer_email := lower(trim(coalesce(
    p_payload#>>'{Data,Buyer,Email}',
    p_payload#>>'{Data,Member,Email}',
    p_payload#>>'{Data,member,Email}',
    ''
  )));
  v_purchase_id := coalesce(
    p_payload#>>'{Data,Purchase,PaymentId}',
    p_payload#>>'{Data,Purchase,Id}',
    p_payload#>>'{Data,SubscriptionId}',
    v_event_id
  );
  v_has_purchase_reference := coalesce(
    p_payload#>>'{Data,Purchase,PaymentId}',
    p_payload#>>'{Data,Purchase,Id}',
    p_payload#>>'{Data,SubscriptionId}',
    ''
  ) <> '';

  if v_event_id = '' or v_event_type = '' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_payload');
  end if;

  begin
    insert into public.lastlink_webhook_events(id, event_type, is_test, buyer_email, payload)
    values(v_event_id, v_event_type, v_is_test, nullif(v_buyer_email,''), p_payload);
  exception when unique_violation then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end;

  if v_is_test then
    update public.lastlink_webhook_events set processed_at = now() where id = v_event_id;
    return jsonb_build_object('ok', true, 'test', true);
  end if;

  if v_buyer_email = '' then
    update public.lastlink_webhook_events set processing_error = 'buyer_email_missing' where id = v_event_id;
    return jsonb_build_object('ok', true, 'ignored', 'buyer_email_missing');
  end if;

  v_grant_event := v_event_lower in ('purchase_order_confirmed','recurrent_payment');
  v_revoke_event := v_event_lower in ('payment_refund','payment_chargeback','product_access_ended','subscription_expired');

  for v_product in
    select value from jsonb_array_elements(
      case
        when jsonb_typeof(p_payload#>'{Data,Products}') = 'array' then p_payload#>'{Data,Products}'
        else '[]'::jsonb
      end
    )
  loop
    v_product_objects := v_product_objects + 1;
    v_product_id := coalesce(v_product->>'Id','');
    v_mapped_entitlement := null;
    select entitlement into v_mapped_entitlement
    from public.lastlink_products
    where lastlink_product_id = v_product_id and active
    limit 1;

    if v_mapped_entitlement is not null then
      v_recognized_products := v_recognized_products + 1;
      if v_grant_event then
        insert into public.purchase_entitlements(email, entitlement, purchase_id, product_id, active, revoked_at, source_event_id)
        values(v_buyer_email, v_mapped_entitlement, v_purchase_id, v_product_id, true, null, v_event_id)
        on conflict(email, entitlement, purchase_id) do update set
          active = true,
          revoked_at = null,
          source_event_id = excluded.source_event_id,
          product_id = excluded.product_id,
          updated_at = now();
      elsif v_revoke_event then
        update public.purchase_entitlements
        set active = false, revoked_at = now(), source_event_id = v_event_id, updated_at = now()
        where email = v_buyer_email
          and entitlement = v_mapped_entitlement
          and (
            purchase_id = v_purchase_id
            or (not v_has_purchase_reference and product_id = v_product_id)
          );
      end if;
    end if;
  end loop;

  if jsonb_typeof(p_payload#>'{Data,Product}') = 'object' then
    v_product_objects := v_product_objects + 1;
    v_product_id := coalesce(p_payload#>>'{Data,Product,Id}','');
    v_mapped_entitlement := null;
    select entitlement into v_mapped_entitlement
    from public.lastlink_products
    where lastlink_product_id = v_product_id and active
    limit 1;

    if v_mapped_entitlement is not null then
      v_recognized_products := v_recognized_products + 1;
      if v_grant_event then
        insert into public.purchase_entitlements(email, entitlement, purchase_id, product_id, active, revoked_at, source_event_id)
        values(v_buyer_email, v_mapped_entitlement, v_purchase_id, v_product_id, true, null, v_event_id)
        on conflict(email, entitlement, purchase_id) do update set
          active = true,
          revoked_at = null,
          source_event_id = excluded.source_event_id,
          product_id = excluded.product_id,
          updated_at = now();
      elsif v_revoke_event then
        update public.purchase_entitlements
        set active = false, revoked_at = now(), source_event_id = v_event_id, updated_at = now()
        where email = v_buyer_email
          and entitlement = v_mapped_entitlement
          and (
            purchase_id = v_purchase_id
            or (not v_has_purchase_reference and product_id = v_product_id)
          );
      end if;
    end if;
  end if;

  -- Some legacy Lastlink revocation payloads do not include Product/Products.
  -- Only then is it safe to fall back to the purchase id. If a product is present,
  -- revocation stays scoped to that product so an order bump cannot revoke the app.
  if v_revoke_event and v_product_objects = 0 then
    update public.purchase_entitlements
    set active = false, revoked_at = now(), source_event_id = v_event_id, updated_at = now()
    where email = v_buyer_email and purchase_id = v_purchase_id;
  end if;

  perform public.recompute_customer_access(v_buyer_email);

  update public.customer_access set
    last_purchase_id = v_purchase_id,
    last_event_id = v_event_id,
    last_event_type = v_event_type,
    last_event_at = coalesce((p_payload->>'CreatedAt')::timestamptz, now()),
    revoked_reason = case when v_revoke_event then v_event_type else null end,
    updated_at = now()
  where email = v_buyer_email;

  update public.lastlink_webhook_events
  set processed_at = now(),
      processing_error = case
        when (v_grant_event or v_revoke_event) and v_product_objects > 0 and v_recognized_products = 0 then 'no_mapped_product'
        else null
      end
  where id = v_event_id;

  return jsonb_build_object(
    'ok', true,
    'recognized_products', v_recognized_products,
    'product_objects', v_product_objects
  );
exception when others then
  if v_event_id is not null and v_event_id <> '' then
    update public.lastlink_webhook_events set processing_error = sqlerrm where id = v_event_id;
  end if;
  raise;
end;
$function$;

drop policy if exists user_kv_challenge_requires_entitlement on public.user_kv;
create policy user_kv_challenge_requires_entitlement
on public.user_kv
as restrictive
for all
to authenticated
using (
  lower(key) not like 'challenge%'
  or coalesce((public.current_entitlements()->>'challenge')::boolean, false)
)
with check (
  lower(key) not like 'challenge%'
  or coalesce((public.current_entitlements()->>'challenge')::boolean, false)
);
