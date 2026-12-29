-- Three short, fictional contract texts for the AI review demo, each with an
-- answer prepared in advance. Demo mode returns that answer, so the public demo
-- needs no AI key and costs nothing.
create table public.sample_contracts (
  id              integer primary key,
  contract_id     integer not null unique references public.contracts (id),
  title           text not null,
  body            text not null,
  demo_extraction jsonb not null check (jsonb_typeof(demo_extraction) = 'object')
);
comment on table  public.sample_contracts is 'Fictional contract texts for the AI review demo.';
comment on column public.sample_contracts.id is 'Primary key.';
comment on column public.sample_contracts.contract_id is 'The contract this text belongs to (contracts.id).';
comment on column public.sample_contracts.title is 'Name shown in the app.';
comment on column public.sample_contracts.body is 'The contract text (fictional).';
comment on column public.sample_contracts.demo_extraction is 'The prepared answer that demo mode returns.';

-- Everyone can read it. Nobody can change it through the API.
alter table public.sample_contracts enable row level security;
revoke all on public.sample_contracts from anon, authenticated;
grant select on public.sample_contracts to anon, authenticated;
create policy "Anyone can read" on public.sample_contracts for select to anon, authenticated using (true);
