-- Reports: every view whose name starts with "report_" shows up in the app.
--
-- To add your own, run this in the SQL editor of Supabase Studio:
--
--   create view public.report_my_report with (security_invoker = true) as
--   select ... ;
--   comment on view public.report_my_report is 'Title
--   One sentence that says what it answers.';
--   grant select on public.report_my_report to anon, authenticated;
--
-- Column names decide the format: "..._usd" is money, "..._pct" is percent.
-- Reports are public, like all sample data in this project.

create view public.report_spend_by_team with (security_invoker = true) as
select v.owner_team as team,
       count(distinct v.id) as vendors,
       count(*) as contracts,
       sum(c.annual_value_usd) as annual_value_usd,
       round(100 * sum(c.annual_value_usd) / sum(sum(c.annual_value_usd)) over (), 1) as share_pct
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status <> 'terminated'
group by v.owner_team
order by annual_value_usd desc, team;
comment on view public.report_spend_by_team is 'Spend by team
Which teams own the most contract spend?';

create view public.report_top_vendors with (security_invoker = true) as
select v.name as vendor,
       v.category,
       sum(c.annual_value_usd) as annual_value_usd,
       round(100 * sum(c.annual_value_usd) / sum(sum(c.annual_value_usd)) over (), 1) as share_pct,
       round(100 * sum(sum(c.annual_value_usd)) over (order by sum(c.annual_value_usd) desc, v.name)
         / sum(sum(c.annual_value_usd)) over (), 1) as running_total_pct
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status <> 'terminated'
group by v.id, v.name, v.category
order by annual_value_usd desc, v.name;
comment on view public.report_top_vendors is 'Top vendors
How much of the spend sits with only a few vendors? Negotiate with these first.';

create view public.report_no_price_cap with (security_invoker = true) as
select v.name as vendor,
       c.contract_type,
       c.annual_value_usd,
       round(c.annual_value_usd * 0.10, 2) as cost_of_10_pct_increase_usd,
       c.notice_deadline,
       c.renewal_date
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status <> 'terminated'
  and c.auto_renew
  and c.price_increase_cap_pct is null
  and c.annual_value_usd > 0
order by c.annual_value_usd desc;
comment on view public.report_no_price_cap is 'Auto-renewal without a price cap
Which contracts renew by themselves at any price the vendor likes?';

create view public.report_missing_dpa with (security_invoker = true) as
select v.name as vendor,
       v.owner_team as team,
       v.risk_level,
       c.data_access,
       c.annual_value_usd,
       c.renewal_date
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status <> 'terminated'
  and not c.dpa_signed
  and c.data_access <> 'none'
order by (c.data_access = 'customer data') desc, c.annual_value_usd desc;
comment on view public.report_missing_dpa is 'Data access without a DPA
Which vendors can see our data without a signed data processing agreement?';

create view public.report_high_risk_vendors with (security_invoker = true) as
select v.name as vendor,
       v.category,
       v.owner_team as team,
       bool_or(c.data_access = 'customer data') as sees_customer_data,
       bool_and(c.dpa_signed) as dpa_signed,
       sum(c.annual_value_usd) as annual_value_usd,
       min(c.notice_deadline) as next_notice_deadline
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status <> 'terminated'
  and v.risk_level = 'high'
group by v.id, v.name, v.category, v.owner_team
order by annual_value_usd desc;
comment on view public.report_high_risk_vendors is 'High-risk vendors
What do we spend with them, what can they see, and when can we next act?';

create view public.report_notice_calendar with (security_invoker = true) as
select to_char(c.notice_deadline, 'YYYY-MM') as month,
       count(*) as contracts,
       sum(c.annual_value_usd) as annual_value_usd,
       string_agg(v.name, ', ' order by c.notice_deadline, v.name) as vendors
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status <> 'terminated'
group by to_char(c.notice_deadline, 'YYYY-MM')
order by month;
comment on view public.report_notice_calendar is 'Notice deadlines by month
When will procurement be busy, and how much money is at stake?';

create view public.report_request_pipeline with (security_invoker = true) as
select status,
       count(*) as requests,
       sum(estimated_annual_cost_usd) as estimated_annual_cost_usd,
       min(created_at)::date as oldest_request,
       public.app_today() - min(created_at)::date as oldest_age_days
from public.intake_requests
group by status
order by array_position(array['new', 'in review', 'approved', 'rejected'], status);
comment on view public.report_request_pipeline is 'New tool requests
How much new spend is waiting for a decision, and for how long?';

create view public.report_cloud_price_mix with (security_invoker = true) as
select provider,
       service_name as service,
       sum(effective_cost) as cost_usd,
       coalesce(sum(effective_cost) filter (where pricing_category = 'Standard'), 0) as full_price_usd,
       coalesce(sum(effective_cost) filter (where commitment_status = 'Used'), 0) as commitment_used_usd,
       coalesce(sum(effective_cost) filter (where commitment_status = 'Unused'), 0) as commitment_unused_usd,
       coalesce(sum(effective_cost) filter (where pricing_category = 'Dynamic'), 0) as spare_capacity_usd,
       round(100 * coalesce(sum(effective_cost) filter (where pricing_category = 'Standard'), 0) / sum(effective_cost), 1) as full_price_pct
from public.cloud_bill_lines
group by provider, service_name
order by cost_usd desc;
comment on view public.report_cloud_price_mix is 'Cloud: full price or discount
For each cloud service, how much do we buy at full price?';

grant select on public.report_spend_by_team, public.report_top_vendors, public.report_no_price_cap,
                public.report_missing_dpa, public.report_high_risk_vendors, public.report_notice_calendar,
                public.report_request_pipeline, public.report_cloud_price_mix
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- The list of reports, each with the SQL it really runs. A view must have
-- security_invoker on, so a report can never show more than its reader may see.
-- ---------------------------------------------------------------------------
create function public.list_reports()
returns table (name text, title text, description text, sql text)
language sql stable
set search_path = public, pg_temp
as $$
  select c.relname::text,
         coalesce(nullif(btrim(split_part(d.comment, E'\n', 1)), ''), c.relname::text),
         coalesce(btrim(substr(d.comment, length(split_part(d.comment, E'\n', 1)) + 2)), ''),
         btrim(pg_get_viewdef(c.oid, true))
  from pg_class c
  cross join lateral (select obj_description(c.oid, 'pg_class') as comment) d
  where c.relnamespace = 'public'::regnamespace
    and c.relkind = 'v'
    and starts_with(c.relname, 'report_')
    and c.reloptions && array['security_invoker=true', 'security_invoker=on', 'security_invoker=1']
    and has_table_privilege(c.oid, 'select')
  order by 2
$$;
comment on function public.list_reports() is 'All views that start with report_, with title, description and SQL.';
grant execute on function public.list_reports() to anon, authenticated;
