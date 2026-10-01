-- Same entitlement pipeline; a product may now grant more than one module.
alter table public.lastlink_products
  add column if not exists additional_entitlements text[] not null default '{}';
alter table public.lastlink_products
  add constraint lastlink_products_additional_entitlements_check
  check (additional_entitlements <@ array['finance_ai','challenge']::text[]
    and array_position(additional_entitlements, null) is null);

insert into public.lastlink_products(lastlink_product_id,name,entitlement,additional_entitlements,active)
values ('a12b77c3-b335-4613-a407-a8b409db1894','Combo Controle IA + Desafio','finance_ai',array['challenge'],true)
on conflict(lastlink_product_id) do update set
  entitlement=excluded.entitlement, additional_entitlements=excluded.additional_entitlements,
  active=true, updated_at=now();

-- Keep overlapping grants from combo + individual products independently refundable.
-- Existing manual records without a product retain a stable, non-Lastlink source.
update public.purchase_entitlements set product_id='manual:' || entitlement where product_id is null;
alter table public.purchase_entitlements alter column product_id set not null;
alter table public.purchase_entitlements drop constraint purchase_entitlements_pkey;
alter table public.purchase_entitlements add primary key(email,entitlement,purchase_id,product_id);

create or replace function public.process_lastlink_webhook(p_secret text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $function$
declare
  expected_hash text;
  v_event_id text := coalesce(p_payload->>'Id','');
  v_event_type text := coalesce(p_payload->>'Event','');
  v_event_lower text := lower(v_event_type);
  v_is_test boolean := coalesce((p_payload->>'IsTest')::boolean,false);
  v_email text := lower(trim(coalesce(p_payload#>>'{Data,Buyer,Email}',p_payload#>>'{Data,Member,Email}',p_payload#>>'{Data,member,Email}','')));
  v_purchase_id text := coalesce(nullif(p_payload#>>'{Data,Purchase,PaymentId}',''),nullif(p_payload#>>'{Data,Purchase,Id}',''),nullif(p_payload#>>'{Data,SubscriptionId}',''));
  v_ids text[];
  v_key text;
  v_legacy_key text;
  v_product_id text;
  v_entitlement text;
  v_entitlements text[];
  v_grant boolean := v_event_lower in ('purchase_order_confirmed','recurrent_payment');
  v_revoke boolean := v_event_lower in ('payment_refund','payment_chargeback','product_access_ended','subscription_expired');
  v_recognized integer := 0;
  v_error text;
  v_event_at timestamptz;
begin
  select secret_hash into expected_hash from public.integration_secrets where name='lastlink_webhook';
  if expected_hash is null or encode(digest(coalesce(p_secret,''),'sha256'),'hex') <> expected_hash then
    raise exception 'unauthorized' using errcode='42501';
  end if;
  if v_event_id='' or v_event_type='' then
    return jsonb_build_object('ok',false,'reason','invalid_payload');
  end if;
  select coalesce(array_agg(pid order by pid),'{}'::text[]) into v_ids
  from (
    select value->>'Id' as pid from jsonb_array_elements(case when jsonb_typeof(p_payload#>'{Data,Products}')='array' then p_payload#>'{Data,Products}' else '[]'::jsonb end)
    union select p_payload#>>'{Data,Product,Id}'
  ) products where coalesce(pid,'')<>'';
  v_legacy_key := v_event_id || case when cardinality(v_ids)>0 then '|' || array_to_string(v_ids,',') else '' end;
  v_key := v_legacy_key || '|' || v_event_lower;

  -- Serialize all updates to one customer's purchases and consolidated access.
  if v_email<>'' then perform pg_advisory_xact_lock(hashtextextended('lastlink:' || v_email,0)); end if;
  -- Accept retries of events processed before this migration as duplicates too.
  if exists(select 1 from public.lastlink_webhook_events where id=v_legacy_key
      and lower(event_type)=v_event_lower and processed_at is not null and processing_error is null) then
    return jsonb_build_object('ok',true,'duplicate',true);
  end if;
  insert into public.lastlink_webhook_events(id,event_type,is_test,buyer_email,payload)
  values(v_key,v_event_type,v_is_test,nullif(v_email,''),p_payload)
  on conflict(id) do nothing;
  if not found then return jsonb_build_object('ok',true,'duplicate',true); end if;
  if v_is_test then
    update public.lastlink_webhook_events set processed_at=now() where id=v_key;
    return jsonb_build_object('ok',true,'test',true);
  end if;
  if v_email='' then v_error := 'buyer_email_missing';
  elsif not (v_grant or v_revoke) then
    update public.lastlink_webhook_events set processed_at=now() where id=v_key;
    return jsonb_build_object('ok',true,'ignored','event_does_not_change_access');
  elsif v_purchase_id is null then v_error := 'purchase_reference_missing';
  end if;
  if v_error is not null then
    update public.lastlink_webhook_events set processed_at=now(),processing_error=v_error where id=v_key;
    return jsonb_build_object('ok',true,'ignored',v_error);
  end if;

  foreach v_product_id in array v_ids loop
    v_entitlements := null;
    select array_prepend(entitlement,additional_entitlements) into v_entitlements
    from public.lastlink_products where lastlink_product_id=v_product_id and active;
    if v_entitlements is null then continue; end if;
    v_recognized := v_recognized+1;
    for v_entitlement in select distinct unnest(v_entitlements) loop
      if v_grant then
        insert into public.purchase_entitlements(email,entitlement,purchase_id,product_id,active,revoked_at,source_event_id)
        values(v_email,v_entitlement,v_purchase_id,v_product_id,true,null,v_key)
        on conflict(email,entitlement,purchase_id,product_id) do update set
          source_event_id=excluded.source_event_id,updated_at=now()
        -- A delayed confirmation cannot resurrect a refunded transaction.
        where public.purchase_entitlements.active;
      else
        -- Persist the revocation even if it arrived before the confirmation.
        insert into public.purchase_entitlements(email,entitlement,purchase_id,product_id,active,revoked_at,source_event_id)
        values(v_email,v_entitlement,v_purchase_id,v_product_id,false,now(),v_key)
        on conflict(email,entitlement,purchase_id,product_id) do update set
          active=false,revoked_at=now(),source_event_id=excluded.source_event_id,updated_at=now();
      end if;
    end loop;
  end loop;
  if v_revoke and cardinality(v_ids)=0 then
    update public.purchase_entitlements set active=false,revoked_at=now(),source_event_id=v_key,updated_at=now()
    where email=v_email and purchase_id=v_purchase_id;
  end if;
  perform public.recompute_customer_access(v_email);
  begin v_event_at := (p_payload->>'CreatedAt')::timestamptz;
  exception when invalid_datetime_format or datetime_field_overflow then v_event_at := now(); end;
  update public.customer_access set last_purchase_id=v_purchase_id,last_event_id=v_key,
    last_event_type=v_event_type,last_event_at=coalesce(v_event_at,now()),
    revoked_reason=case when v_revoke then v_event_type else null end,updated_at=now()
  where email=v_email;
  v_error := case when cardinality(v_ids)>0 and v_recognized<cardinality(v_ids) then 'unmapped_product' end;
  update public.lastlink_webhook_events set processed_at=now(),processing_error=v_error where id=v_key;
  return jsonb_build_object('ok',true,'recognized_products',v_recognized,'product_objects',cardinality(v_ids));
end;
$function$;

-- Recover the combo's separate provenance from approved payloads already received.
-- Never replay approval over a later refund/chargeback of that same transaction.
do $backfill$
declare r record;
begin
  for r in
    select distinct on (e.buyer_email,e.payload#>>'{Data,Purchase,PaymentId}')
      e.buyer_email as email,e.payload#>>'{Data,Purchase,PaymentId}' as purchase_id,e.id
    from public.lastlink_webhook_events e
    where not e.is_test and lower(e.event_type)='purchase_order_confirmed'
      and nullif(e.buyer_email,'') is not null
      and nullif(e.payload#>>'{Data,Purchase,PaymentId}','') is not null
      and (e.payload#>'{Data,Products}') @> '[{"Id":"a12b77c3-b335-4613-a407-a8b409db1894"}]'::jsonb
      and not exists(
        select 1 from public.lastlink_webhook_events revoked
        where not revoked.is_test and revoked.buyer_email=e.buyer_email
          and lower(revoked.event_type) in ('payment_refund','payment_chargeback','product_access_ended','subscription_expired')
          and revoked.payload#>>'{Data,Purchase,PaymentId}'=e.payload#>>'{Data,Purchase,PaymentId}'
          and (revoked.payload#>'{Data,Products}' @> '[{"Id":"a12b77c3-b335-4613-a407-a8b409db1894"}]'::jsonb
            or revoked.payload#>>'{Data,Product,Id}'='a12b77c3-b335-4613-a407-a8b409db1894'
            or (revoked.payload#>'{Data,Products}' is null and revoked.payload#>'{Data,Product}' is null))
      )
    order by e.buyer_email,e.payload#>>'{Data,Purchase,PaymentId}',e.received_at desc
  loop
    insert into public.purchase_entitlements(email,entitlement,purchase_id,product_id,active,source_event_id)
    select r.email,ent,r.purchase_id,'a12b77c3-b335-4613-a407-a8b409db1894',true,r.id
    from unnest(array['finance_ai','challenge']) ent
    on conflict(email,entitlement,purchase_id,product_id) do nothing;
    perform public.recompute_customer_access(r.email);
  end loop;
end;
$backfill$;
