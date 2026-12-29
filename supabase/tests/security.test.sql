-- Checks who can read and write. Run with: npm run test:db
-- Everything happens in one transaction that is undone at the end.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- Two test users: one is an owner, the other only has an account.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'pgtap-owner@example.com'),
  ('00000000-0000-0000-0000-000000000002', 'pgtap-other@example.com');
insert into public.app_owners (user_id) values ('00000000-0000-0000-0000-000000000001');

select is(
  (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  0::bigint, 'RLS is on for every table');

-- Visitor -------------------------------------------------------------------
set local role anon;
select is((select count(*) from public.vendors), 25::bigint, 'visitor can read vendors');
select isnt_empty('select 1 from public.renewals_due', 'visitor can read renewals_due');
select isnt_empty('select 1 from public.spend_by_category', 'visitor can read spend_by_category');
select throws_ok('select * from public.app_owners', '42501', null, 'visitor cannot see owners');
select throws_ok($$insert into public.vendors (name, category, owner_team, risk_level) values ('X', 'SaaS', 'data', 'low')$$, '42501', null, 'visitor cannot add vendors');
select throws_ok('update public.contracts set annual_value_usd = 1', '42501', null, 'visitor cannot edit contracts');
select throws_ok($$insert into public.intake_requests (requester_team, tool_name, business_reason, estimated_annual_cost_usd) values ('data', 'X', 'X', 1)$$, '42501', null, 'visitor cannot submit intake requests');
select throws_ok('delete from public.contract_terms_extracted', '42501', null, 'visitor cannot delete extracted terms');
select is((select count(*) from public.sample_contracts), 3::bigint, 'visitor can read the sample contracts');
select isnt_empty('select 1 from public.cloud_findings', 'visitor can read the cloud findings');
select throws_ok($$insert into public.cloud_decisions values ('pgtap', 'keep')$$, '42501', null, 'visitor cannot decide about findings');
select throws_ok('delete from public.cloud_bill_lines', '42501', null, 'visitor cannot change the cloud bill');
select isnt_empty('select 1 from public.list_reports()', 'visitor can list the reports');
select throws_ok('create view public.report_x as select 1', '42501', null, 'visitor cannot create reports');
select throws_ok('update public.sample_contracts set body = body', '42501', null, 'visitor cannot edit the sample contracts');
reset role;

-- Signed in, but not an owner -----------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is(public.is_owner(), false, 'other user is not an owner');
select is((select count(*) from public.contracts), 30::bigint, 'other user can read contracts');
select throws_ok($$insert into public.intake_requests (requester_team, tool_name, business_reason, estimated_annual_cost_usd) values ('data', 'X', 'X', 1)$$, '42501', null, 'other user cannot submit intake requests');
select is_empty($$update public.contracts set annual_value_usd = 1 returning id$$, 'other user cannot edit contracts');
select is_empty($$delete from public.intake_requests returning id$$, 'other user cannot delete requests');
select throws_ok($$insert into public.contract_terms_extracted (contract_id, confidence) values (1, 0.9)$$, '42501', null, 'other user cannot save extracted terms');
select throws_ok($$insert into public.cloud_decisions values ('pgtap', 'keep')$$, '42501', null, 'other user cannot decide about findings');
select throws_ok($$insert into public.app_owners (user_id) values ('00000000-0000-0000-0000-000000000002')$$, '42501', null, 'other user cannot make themselves an owner');
reset role;

-- Owner ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is(public.is_owner(), true, 'owner is an owner');
select lives_ok($$insert into public.intake_requests (requester_team, tool_name, business_reason, estimated_annual_cost_usd) values ('data', 'X', 'X', 1)$$, 'owner can submit intake requests');
select isnt_empty($$update public.contracts set status = 'renewing' where id = 2 returning id$$, 'owner can edit contracts');
select throws_ok($$insert into public.contract_terms_extracted (contract_id, confidence, approved_by_human) values (1, 0.9, true)$$, '23514', null, 'approved terms need an approval time');
select lives_ok($$insert into public.cloud_decisions values ('pgtap', 'reduce')$$, 'owner can decide about findings');
select throws_ok($$insert into public.cloud_decisions values ('pgtap-2', 'ignore')$$, '23514', null, 'a decision is reduce, keep or investigate');
select lives_ok($$insert into public.contract_terms_extracted (contract_id, confidence, approved_by_human, approved_at) values (1, 0.9, true, now())$$, 'owner can approve extracted terms');
reset role;

select * from finish();
rollback;
