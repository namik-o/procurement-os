-- Views used by the app screens. "security_invoker" means a view follows the
-- same read rules as the person using it.

-- 1. Contracts whose notice deadline falls in the next 90 days
create view public.renewals_due with (security_invoker = true) as
select c.id as contract_id,
       v.name as vendor,
       v.category,
       v.owner_team,
       v.risk_level,
       c.contract_type,
       c.annual_value_usd,
       c.auto_renew,
       c.notice_days,
       c.price_increase_cap_pct,
       c.status,
       c.renewal_date,
       c.notice_deadline,
       c.notice_deadline - public.app_today() as days_remaining
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status in ('active', 'renewing')
  and c.notice_deadline between public.app_today() and public.app_today() + 90
order by c.notice_deadline, c.id;
comment on view public.renewals_due is
  'Running contracts whose notice deadline is in the next 90 days, most urgent first.';

-- 2. Annual contract value by category and owner team
create view public.spend_by_category with (security_invoker = true) as
select v.category,
       v.owner_team,
       count(*) as contract_count,
       sum(c.annual_value_usd) as annual_value_usd
from public.contracts c
join public.vendors v on v.id = c.vendor_id
where c.status in ('active', 'renewing')
group by v.category, v.owner_team
order by v.category, v.owner_team;
comment on view public.spend_by_category is
  'Annual value of running contracts (terminated ones are left out).';
