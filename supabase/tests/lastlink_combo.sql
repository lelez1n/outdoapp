-- Run inside a transaction and ROLLBACK. No real payment or persistent test account.
-- The temporary integration hash is visible only to this transaction.
begin;
update public.integration_secrets set secret_hash=encode(extensions.digest('outdo-transaction-test','sha256'),'hex') where name='lastlink_webhook';
create temporary table combo_test_results(test text,status text) on commit drop;
create or replace function pg_temp.check_result(label text,passed boolean) returns void language plpgsql as $$
begin
  if passed is distinct from true then raise exception 'FAILED: %',label; end if;
  insert into combo_test_results values(label,'OK');
end; $$;
create or replace function pg_temp.fixture(event_id text,event_name text,email text,payment_id text,products text[],offer_id text default 'test-offer') returns jsonb language sql as $$
select jsonb_build_object('Id',event_id,'Event',event_name,'IsTest',false,'CreatedAt',now(),
  'Data',jsonb_build_object('Buyer',jsonb_build_object('Email',email),
    'Offer',jsonb_build_object('Id',offer_id),
    'Purchase',jsonb_build_object('PaymentId',payment_id,'PaymentDate',now(),'Payment',jsonb_build_object('PaymentMethod','pix')),
    'Products',(select coalesce(jsonb_agg(jsonb_build_object('Id',id)),'[]'::jsonb) from unnest(products) id)));
$$;
do $test$
#variable_conflict use_variable
declare
  main text := '736c7b94-2715-46c5-84d0-2f712af9d206';
  finance text := 'e0d01a18-4c93-47a3-a299-d0459e46a600';
  challenge text := 'f2cc9b33-7b46-4925-a89d-583067db8c91';
  combo text := 'a12b77c3-b335-4613-a407-a8b409db1894';
  email text := 'combo-transaction-test@exemplo.invalid';
  result jsonb;
  access_row public.customer_access%rowtype;
  count_before integer;
begin
  begin
    perform public.process_lastlink_webhook('wrong',pg_temp.fixture('combo-test-wrong','Purchase_Order_Confirmed',email,'test-0',array[main]));
    raise exception 'Wrong secret accepted';
  exception when insufficient_privilege then perform pg_temp.check_result('Invalid secret rejected',true); end;

  result := public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-1','Purchase_Order_Confirmed',email,'test-1',array[main,challenge]));
  select * into access_row from public.customer_access where customer_access.email=email;
  perform pg_temp.check_result('Principal + Desafio',access_row.app_active and access_row.challenge_active and not access_row.finance_ai_active);
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-2','Purchase_Order_Confirmed',email,'test-2',array[main,combo]));
  select * into access_row from public.customer_access where customer_access.email=email;
  perform pg_temp.check_result('Principal + Combo',access_row.app_active and access_row.challenge_active and access_row.finance_ai_active);
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-3','Purchase_Order_Confirmed',email,'test-3',array[main,combo,finance]));
  perform pg_temp.check_result('Combo + individual independent rows',(select count(*)=2 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-3' and entitlement='finance_ai'));
  select count(*) into count_before from public.purchase_entitlements where purchase_entitlements.email=email;
  result := public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-3','Purchase_Order_Confirmed',email,'test-3',array[finance,combo,main]));
  perform pg_temp.check_result('Repeat/reordered products idempotent',coalesce((result->>'duplicate')::boolean,false) and (select count(*)=count_before from public.purchase_entitlements where purchase_entitlements.email=email));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-3-refund','Payment_Refund',email,'test-3',array[combo]));
  perform pg_temp.check_result('Combo refund keeps individual and app',(select count(*)=2 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-3' and active) and (select count(*)=2 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-3' and product_id=combo and not active));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-4','Purchase_Order_Confirmed','  COMBO-TRANSACTION-TEST@EXEMPLO.INVALID  ','test-4',array[challenge]));
  perform pg_temp.check_result('Email normalized',(select count(*)=1 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-4'));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-5','Purchase_Order_Confirmed',email,'test-5',array[main,combo],'different-backredirect-offer'));
  perform pg_temp.check_result('Different offer same product mapping',(select count(*)=3 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-5' and active));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-pending','Payment_Pending',email,'test-pending',array[main,combo]));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-expired','Payment_Expired',email,'test-expired',array[main,combo]));
  perform pg_temp.check_result('Pending/expired Pix grants nothing',not exists(select 1 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id in ('test-pending','test-expired')));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-pix','Purchase_Order_Confirmed',email,'test-pending',array[main,combo]));
  perform pg_temp.check_result('Approved Pix grants all',(select count(*)=3 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-pending' and active));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-chargeback','Payment_Chargeback',email,'test-2',array[combo]));
  perform pg_temp.check_result('Chargeback scoped to transaction',(select count(*)=2 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-2' and not active) and (select count(*)=1 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-2' and active and entitlement='app'));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-delay','Purchase_Order_Confirmed',email,'test-2',array[combo]));
  perform pg_temp.check_result('Late approval cannot undo chargeback',not exists(select 1 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-2' and product_id=combo and active));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-pre-refund','Payment_Refund',email,'test-late',array[combo]));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-post-grant','Purchase_Order_Confirmed',email,'test-late',array[combo]));
  perform pg_temp.check_result('Refund before approval remains revoked',not exists(select 1 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-late' and active));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-split','Purchase_Order_Confirmed',email,'test-split',array[main]));
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-split','Purchase_Order_Confirmed',email,'test-split',array[combo]));
  perform pg_temp.check_result('Same event ID separate products',(select count(*)=3 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-split' and active));
  perform pg_temp.check_result('Purchase before account stored',not exists(select 1 from auth.users where lower(trim(auth.users.email))=email) and (select app_active and finance_ai_active and challenge_active from public.customer_access where customer_access.email=email));
  perform set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000000123','email',upper(email),'role','authenticated')::text,true);
  result := public.current_entitlements();
  perform pg_temp.check_result('Login entitlement lookup by email',(result->>'app')::boolean and (result->>'finance_ai')::boolean and (result->>'challenge')::boolean);
  perform public.process_lastlink_webhook('outdo-transaction-test',pg_temp.fixture('combo-test-noref','Payment_Refund',email,null,array[combo]));
  perform pg_temp.check_result('Refund without transaction logged safely',(select processing_error='purchase_reference_missing' from public.lastlink_webhook_events where id like 'combo-test-noref|%') and (select count(*)=2 from public.purchase_entitlements where purchase_entitlements.email=email and purchase_id='test-split' and product_id=combo and active));
  perform pg_temp.check_result('Processed event logs',not exists(select 1 from public.lastlink_webhook_events where id like 'combo-test-%' and (processed_at is null or (processing_error is not null and id not like 'combo-test-noref|%'))));
end; $test$;
select * from combo_test_results;
rollback;
