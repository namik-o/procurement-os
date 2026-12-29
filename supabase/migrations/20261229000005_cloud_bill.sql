-- Cloud bill review: one month of AWS and Google Cloud costs in the open FOCUS
-- format, how busy the servers were, and what we decided about each finding.
-- The provider names are real. Every price, quantity and usage figure is invented.

create table public.cloud_bill_lines (
  id                 integer generated always as identity primary key,
  provider           text not null check (provider in ('AWS', 'Google Cloud')),
  charge_date        date not null,
  service_category   text not null,
  service_name       text not null,
  account            text not null,
  region             text not null,
  charge_category    text not null,
  charge_description text not null,
  pricing_category   text not null check (pricing_category in ('Standard', 'Committed', 'Dynamic')),
  commitment_id      text,
  commitment_name    text,
  commitment_status  text check (commitment_status in ('Used', 'Unused')),
  consumed_quantity  numeric(18,4),
  consumed_unit      text,
  list_cost          numeric(14,4) not null,
  effective_cost     numeric(14,4) not null,
  team               text,
  product            text,
  env                text
);
create index cloud_bill_lines_group_idx on public.cloud_bill_lines (provider, service_name, product, env);
comment on table  public.cloud_bill_lines is 'Cloud bill lines for November 2026, from the FOCUS files in /data.';
comment on column public.cloud_bill_lines.id is 'Primary key.';
comment on column public.cloud_bill_lines.provider is 'AWS or Google Cloud.';
comment on column public.cloud_bill_lines.charge_date is 'Day of the charge (FOCUS ChargePeriodStart).';
comment on column public.cloud_bill_lines.service_category is 'Kind of service, for example Compute.';
comment on column public.cloud_bill_lines.service_name is 'Service, for example EC2 or BigQuery.';
comment on column public.cloud_bill_lines.account is 'Cloud account or project.';
comment on column public.cloud_bill_lines.region is 'Where it ran.';
comment on column public.cloud_bill_lines.charge_category is 'Usage or Purchase.';
comment on column public.cloud_bill_lines.charge_description is 'Description from the provider.';
comment on column public.cloud_bill_lines.pricing_category is 'Standard (full price), Committed (discount for a promise to spend) or Dynamic (spare capacity).';
comment on column public.cloud_bill_lines.commitment_id is 'The commitment that this line belongs to.';
comment on column public.cloud_bill_lines.commitment_name is 'Name of the commitment.';
comment on column public.cloud_bill_lines.commitment_status is 'Used, or Unused = paid for but nobody used it.';
comment on column public.cloud_bill_lines.consumed_quantity is 'How much was used, in consumed_unit.';
comment on column public.cloud_bill_lines.consumed_unit is 'Unit, for example Hours.';
comment on column public.cloud_bill_lines.list_cost is 'Cost at list price, in US dollars.';
comment on column public.cloud_bill_lines.effective_cost is 'Real cost with upfront payments spread over time, in US dollars. The app shows this one.';
comment on column public.cloud_bill_lines.team is 'Team from the tags. NULL = nobody owns this cost.';
comment on column public.cloud_bill_lines.product is 'Product from the tags.';
comment on column public.cloud_bill_lines.env is 'prod, dev or shared, from the tags.';

create table public.server_usage (
  provider        text not null,
  service_name    text not null,
  product         text not null,
  env             text not null,
  avg_cpu_pct     numeric(5,2) not null check (avg_cpu_pct between 0 and 100),
  peak_cpu_pct    numeric(5,2) not null check (peak_cpu_pct between avg_cpu_pct and 100),
  peak_memory_pct numeric(5,2) not null check (peak_memory_pct between 0 and 100),
  primary key (provider, service_name, product, env)
);
comment on table  public.server_usage is 'How busy each group of servers was in November 2026. Invented. A real one comes from a monitoring tool, because a bill does not contain it.';
comment on column public.server_usage.provider is 'AWS or Google Cloud.';
comment on column public.server_usage.service_name is 'Service, for example EC2.';
comment on column public.server_usage.product is 'Product that runs on the servers.';
comment on column public.server_usage.env is 'prod or dev.';
comment on column public.server_usage.avg_cpu_pct is 'Average processor use, in percent.';
comment on column public.server_usage.peak_cpu_pct is 'Highest processor use in the month, in percent.';
comment on column public.server_usage.peak_memory_pct is 'Highest memory use in the month, in percent.';

create table public.cloud_decisions (
  finding_key text primary key check (btrim(finding_key) <> ''),
  decision    text not null check (decision in ('reduce', 'keep', 'investigate')),
  decided_at  timestamptz not null default now()
);
comment on table  public.cloud_decisions is 'What the owner decided about a finding. No row = not decided yet.';
comment on column public.cloud_decisions.finding_key is 'The finding (cloud_findings.finding_key).';
comment on column public.cloud_decisions.decision is 'reduce, keep or investigate.';
comment on column public.cloud_decisions.decided_at is 'When it was decided.';

-- ---------------------------------------------------------------------------
-- The bill added up, small enough to load at once
-- ---------------------------------------------------------------------------
create view public.cloud_bill_summary with (security_invoker = true) as
select provider, service_name, account, team, env,
       count(*) as line_count,
       sum(effective_cost) as cost_usd,
       coalesce(sum(effective_cost) filter (where commitment_status = 'Unused'), 0) as unused_commitment_usd
from public.cloud_bill_lines
group by provider, service_name, account, team, env;
comment on view public.cloud_bill_summary is 'Cloud cost by provider, service, account, team and environment.';

-- ---------------------------------------------------------------------------
-- Groups of servers: what they cost and how busy they were
-- ---------------------------------------------------------------------------
create view public.cloud_server_groups with (security_invoker = true) as
select b.provider, b.service_name, b.product, b.env, max(b.team) as team,
       sum(b.effective_cost) as cost_usd,
       sum(b.effective_cost) filter (where b.pricing_category = 'Standard') as full_price_usd,
       u.avg_cpu_pct, u.peak_cpu_pct, u.peak_memory_pct,
       case
         when u.peak_cpu_pct < 5 then 'idle'
         -- At half the size, the busiest moment would still stay under 80%.
         when u.peak_cpu_pct < 40 and u.peak_memory_pct < 40 then 'oversized'
         else 'ok'
       end as verdict
from public.cloud_bill_lines b
join public.server_usage u using (provider, service_name, product, env)
group by b.provider, b.service_name, b.product, b.env, u.avg_cpu_pct, u.peak_cpu_pct, u.peak_memory_pct;
comment on view public.cloud_server_groups is 'Cost and use of each group of servers. idle: never above 5% processor use. oversized: processor and memory never above 40%.';

-- ---------------------------------------------------------------------------
-- Findings: where we may pay for more than we use. Savings do not overlap.
-- ---------------------------------------------------------------------------
create view public.cloud_findings with (security_invoker = true) as
with commitments as (
  select provider, commitment_id, max(commitment_name) as name,
         sum(effective_cost) as paid,
         coalesce(sum(effective_cost) filter (where commitment_status = 'Unused'), 0) as unused
  from public.cloud_bill_lines
  where commitment_status is not null
  group by provider, commitment_id
),
-- For each service: the discount our commitments give, and how much of them is wasted
discounts as (
  select provider, service_name,
         1 - sum(effective_cost) filter (where commitment_status = 'Used')
           / sum(list_cost) filter (where commitment_status = 'Used') as discount,
         coalesce(sum(effective_cost) filter (where commitment_status = 'Unused'), 0) / sum(effective_cost) as wasted
  from public.cloud_bill_lines
  where commitment_status is not null
  group by provider, service_name
),
-- Full-price cost per day, without the servers we may switch off or shrink
daily as (
  select b.provider, b.service_name, b.charge_date, sum(b.effective_cost) as cost
  from public.cloud_bill_lines b
  left join public.cloud_server_groups g using (provider, service_name, product, env)
  where b.service_name in ('EC2', 'RDS', 'Compute Engine')
    and b.pricing_category = 'Standard' and b.charge_category = 'Usage'
    and coalesce(g.verdict, 'ok') = 'ok'
  group by b.provider, b.service_name, b.charge_date
),
steady as (
  select provider, service_name, sum(cost) as cost, min(cost) as quietest_day, count(*) as days
  from daily group by provider, service_name
)
-- 1. Commitments with more than 10% unused
select 'commitment:' || commitment_id as finding_key, 'Unused commitment' as kind, provider,
       name as title, null::text as team, unused as cost_usd, round(unused, 2) as saving_usd,
       format('%s%% of this commitment was not used. We pay for it either way until it ends.', round(100 * unused / paid)) as evidence,
       'Move steady servers onto it, or ask the provider to exchange it' as next_step
from commitments where unused > 0.1 * paid
union all
-- 2. Idle servers: all the full-price cost can go
select concat_ws(':', 'idle', provider, service_name, product, env), 'Idle server', provider,
       format('%s for %s (%s)', service_name, product, env), team, cost_usd, round(full_price_usd, 2),
       format('Processor use never went above %s%% all month.', round(peak_cpu_pct)),
       'Ask the owner, take a backup, switch it off'
from public.cloud_server_groups where verdict = 'idle'
union all
-- 3. Oversized servers: half the size. The part under a commitment is paid anyway.
select concat_ws(':', 'oversized', provider, service_name, product, env), 'Oversized server', provider,
       format('%s for %s (%s)', service_name, product, env), team, cost_usd,
       round(least(cost_usd / 2, full_price_usd), 2),
       format('At the busiest moment it used %s%% of its processor and %s%% of its memory.', round(peak_cpu_pct), round(peak_memory_pct)),
       'Try half the size in a quiet week'
from public.cloud_server_groups where verdict = 'oversized'
union all
-- 4. Steady use at full price: commit to 80% of the quietest day. Not where we
--    already waste commitments.
select concat_ws(':', 'steady', s.provider, s.service_name), 'Steady use at full price', s.provider,
       format('%s without a commitment', s.service_name), null, s.cost,
       round(0.8 * s.quietest_day * s.days * d.discount, 2),
       format('Even on the quietest day we paid $%s at full price. Our commitments give %s%% off.', to_char(s.quietest_day, 'FM999,999'), round(100 * d.discount)),
       'Commit in steps, after shrinking what is too big'
from steady s join discounts d using (provider, service_name)
where d.wasted <= 0.1
union all
-- 5. Costs that nobody owns
select 'no-owner:' || provider, 'No owner', provider, 'Costs without a team label', null, sum(effective_cost), null,
       format('%s%% of the bill has no team, so nobody checks it.',
         round(100 * sum(effective_cost) / (select sum(t.effective_cost) from public.cloud_bill_lines t where t.provider = b.provider))),
       'Find the owners and require a team label'
from public.cloud_bill_lines b where team is null
group by provider;
comment on view public.cloud_findings is 'Where we may pay for more than we use, with an estimated saving per month. A person decides.';

-- ---------------------------------------------------------------------------
-- Security: the same rules as the other tables
-- ---------------------------------------------------------------------------
alter table public.cloud_bill_lines enable row level security;
alter table public.server_usage     enable row level security;
alter table public.cloud_decisions  enable row level security;

revoke all on public.cloud_bill_lines, public.server_usage, public.cloud_decisions,
              public.cloud_bill_summary, public.cloud_server_groups, public.cloud_findings
  from anon, authenticated;
grant select on public.cloud_bill_lines, public.server_usage, public.cloud_decisions,
                public.cloud_bill_summary, public.cloud_server_groups, public.cloud_findings
  to anon, authenticated;
grant insert, update, delete on public.cloud_decisions to authenticated;

create policy "Anyone can read" on public.cloud_bill_lines for select to anon, authenticated using (true);
create policy "Anyone can read" on public.server_usage     for select to anon, authenticated using (true);
create policy "Anyone can read" on public.cloud_decisions  for select to anon, authenticated using (true);
create policy "Owner can insert" on public.cloud_decisions for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can update" on public.cloud_decisions for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owner can delete" on public.cloud_decisions for delete to authenticated using ((select public.is_owner()));
