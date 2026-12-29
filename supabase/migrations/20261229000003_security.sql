-- Who can do what:
--   visitor (anon)              read the sample data, change nothing
--   signed in, not an owner     the same as a visitor
--   signed in and in app_owners read, create, edit, approve, delete
--
-- Two locks protect every table: GRANTs decide which actions a role may try,
-- and Row Level Security (RLS) policies decide which rows it may touch.

alter table public.app_owners               enable row level security;
alter table public.vendors                  enable row level security;
alter table public.contracts                enable row level security;
alter table public.intake_requests          enable row level security;
alter table public.contract_terms_extracted enable row level security;

-- Start from zero, then give back only what is needed.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.vendors, public.contracts, public.intake_requests,
                public.contract_terms_extracted,
                public.renewals_due, public.spend_by_category
  to anon, authenticated;
grant insert, update, delete on public.vendors, public.contracts,
                public.intake_requests, public.contract_terms_extracted
  to authenticated;
grant select on public.app_owners to authenticated;

-- A signed-in user can see only their own row in app_owners. No policy allows
-- writing, so nobody can make themselves an owner through the API.
create policy "Users see their own owner row" on public.app_owners
  for select to authenticated using (user_id = (select auth.uid()));

-- True when the signed-in user is an owner.
create function public.is_owner() returns boolean
language sql stable
set search_path = ''
as $$ select exists (select 1 from public.app_owners where user_id = (select auth.uid())) $$;
comment on function public.is_owner() is 'True when the signed-in user is listed in app_owners.';
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- Everyone can read the sample data.
create policy "Anyone can read" on public.vendors                  for select to anon, authenticated using (true);
create policy "Anyone can read" on public.contracts                for select to anon, authenticated using (true);
create policy "Anyone can read" on public.intake_requests          for select to anon, authenticated using (true);
create policy "Anyone can read" on public.contract_terms_extracted for select to anon, authenticated using (true);

-- Only an owner can change it. "using" checks the existing row, "with check"
-- checks the new version of the row.
create policy "Owner can insert" on public.vendors for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can update" on public.vendors for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owner can delete" on public.vendors for delete to authenticated using ((select public.is_owner()));

create policy "Owner can insert" on public.contracts for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can update" on public.contracts for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owner can delete" on public.contracts for delete to authenticated using ((select public.is_owner()));

create policy "Owner can insert" on public.intake_requests for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can update" on public.intake_requests for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owner can delete" on public.intake_requests for delete to authenticated using ((select public.is_owner()));

create policy "Owner can insert" on public.contract_terms_extracted for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can update" on public.contract_terms_extracted for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owner can delete" on public.contract_terms_extracted for delete to authenticated using ((select public.is_owner()));
