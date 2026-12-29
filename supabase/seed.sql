-- Sample data for the fictional company "Northwind Cloud".
-- Every vendor, tool, price and contract here is invented.
-- renewal_date and notice_deadline are not listed: the database calculates them.

insert into public.vendors (id, name, category, owner_team, risk_level, website) values
  ( 1, 'Pellbrook Chat',          'SaaS',                  'people',   'low',    'https://pellbrook.example.com'),
  ( 2, 'Quillmoor Docs',          'SaaS',                  'people',   'medium', 'https://quillmoor.example.com'),
  ( 3, 'Fennimore Boards',        'SaaS',                  'growth',   'low',    'https://fennimore.example.com'),
  ( 4, 'Larkspindle Design',      'SaaS',                  'growth',   'low',    'https://larkspindle.example.com'),
  ( 5, 'Oakhollow HR',            'SaaS',                  'people',   'medium', 'https://oakhollow.example.com'),
  ( 6, 'Brindlemere CRM',         'SaaS',                  'growth',   'high',   'https://brindlemere.example.com'),
  ( 7, 'Cobblewick Analytics',    'SaaS',                  'data',     'medium', 'https://cobblewick.example.com'),
  ( 8, 'Marrowby Sign',           'SaaS',                  'finance',  'low',    'https://marrowby.example.com'),
  ( 9, 'Harrowfen Desk',          'SaaS',                  'support',  'medium', 'https://harrowfen.example.com'),
  (10, 'Stratovane Hosting',      'Cloud',                 'platform', 'high',   'https://stratovane.example.com'),
  (11, 'Nimbusfold Storage',      'Cloud',                 'storage',  'medium', 'https://nimbusfold.example.com'),
  (12, 'Edgewhistle CDN',         'Cloud',                 'platform', 'medium', 'https://edgewhistle.example.com'),
  (13, 'Kelpforge Backup',        'Cloud',                 'database', 'medium', 'https://kelpforge.example.com'),
  (14, 'Gantrylight Monitoring',  'Cloud',                 'platform', 'low',    'https://gantrylight.example.com'),
  (15, 'Cindermind AI',           'AI/LLM',                'data',     'high',   'https://cindermind.example.com'),
  (16, 'Veridrift Models',        'AI/LLM',                'data',     'medium', 'https://veridrift.example.com'),
  (17, 'Echowren Voice',          'AI/LLM',                'support',  'high',   'https://echowren.example.com'),
  (18, 'Promptmoss Labs',         'AI/LLM',                'growth',   'medium', 'https://promptmoss.example.com'),
  (19, 'Ironthistle Identity',    'Security',              'auth',     'high',   'https://ironthistle.example.com'),
  (20, 'Wardenfell Scan',         'Security',              'security', 'low',    'https://wardenfell.example.com'),
  (21, 'Saltgrove Secrets',       'Security',              'security', 'medium', 'https://saltgrove.example.com'),
  (22, 'Hexbarrow Endpoint',      'Security',              'security', 'medium', 'https://hexbarrow.example.com'),
  (23, 'Alderwick & Stone Legal', 'Professional Services', 'finance',  'low',    'https://alderwick.example.com'),
  (24, 'Tallowridge Consulting',  'Professional Services', 'platform', 'medium', 'https://tallowridge.example.com'),
  (25, 'Greyfinch Audit',         'Professional Services', 'security', 'low',    'https://greyfinch.example.com');

insert into public.contracts
  (id, vendor_id, contract_type, start_date, term_months, annual_value_usd, auto_renew,
   notice_days, price_increase_cap_pct, dpa_signed, data_access, status) values
  -- SaaS (contract 9 is the example of a missed notice deadline)
  ( 1,  1, 'Subscription', '2026-02-01', 12,  96000, true,  30, 5.00, true,  'limited',       'renewing'),
  ( 2,  2, 'Subscription', '2026-03-01', 12,  68400, true,  60, null, true,  'limited',       'active'),
  ( 3,  3, 'Subscription', '2026-03-15', 12,  31200, false, 30, null, false, 'none',          'active'),
  ( 4,  4, 'Subscription', '2026-05-10', 12,  47500, true,  60, 7.00, true,  'none',          'active'),
  ( 5,  5, 'Order Form',   '2025-07-01', 24,  84000, true,  90, 4.00, true,  'limited',       'active'),
  ( 6,  6, 'MSA',          '2025-04-01', 36,      0, true,  90, null, true,  'customer data', 'active'),
  ( 7,  6, 'Order Form',   '2026-04-01', 12, 186000, true,  90, 5.00, true,  'customer data', 'renewing'),
  ( 8,  7, 'Order Form',   '2026-09-01', 12, 112000, false, 30, 6.00, true,  'limited',       'active'),
  ( 9,  8, 'Subscription', '2026-01-10', 12,  18600, true,  30, null, true,  'limited',       'active'),
  (10,  9, 'Subscription', '2026-02-20', 12,  74400, false, 45, 5.00, true,  'customer data', 'renewing'),
  -- Cloud
  (11, 10, 'MSA',          '2024-10-01', 36,      0, true,  90, null, true,  'customer data', 'active'),
  (12, 10, 'Order Form',   '2025-10-01', 24, 540000, false, 90, 3.00, true,  'customer data', 'active'),
  (13, 11, 'Order Form',   '2026-04-15', 12, 228000, true,  60, 4.00, true,  'customer data', 'active'),
  (14, 12, 'Order Form',   '2026-07-01', 12, 165000, true,  60, 5.00, true,  'limited',       'active'),
  (15, 13, 'Subscription', '2024-05-01', 36,  58800, true,  90, 5.00, true,  'customer data', 'active'),
  (16, 14, 'Order Form',   '2026-08-01', 12, 204000, false, 60, 6.00, true,  'limited',       'active'),
  -- AI/LLM
  (17, 15, 'Order Form',   '2026-06-01', 12, 310000, true,  90, null, true,  'customer data', 'active'),
  (18, 16, 'Subscription', '2026-10-01', 12, 142000, false, 30, 8.00, false, 'limited',       'active'),
  (19, 17, 'Subscription', '2026-11-01', 12,  36000, true,  30, null, false, 'customer data', 'active'),
  (20, 18, 'SOW',          '2026-09-15', 12,  60000, false, 30, null, true,  'none',          'active'),
  -- Security
  (21, 19, 'Order Form',   '2024-03-20', 36, 132000, true,  60, 5.00, true,  'customer data', 'active'),
  (22, 20, 'Subscription', '2026-05-01', 12,  52800, false, 30, 5.00, true,  'none',          'active'),
  (23, 21, 'Subscription', '2026-08-15', 12,  39600, true,  30, 5.00, true,  'limited',       'active'),
  (24, 22, 'Order Form',   '2025-12-01', 24,  88000, false, 60, 4.00, true,  'limited',       'active'),
  -- Professional Services
  (25, 23, 'MSA',          '2025-01-01', 36,      0, false, 60, null, false, 'none',          'active'),
  (26, 23, 'SOW',          '2026-07-15', 12, 120000, false, 30, 3.00, false, 'none',          'active'),
  (27, 24, 'SOW',          '2026-04-20', 12, 175000, false, 30, null, true,  'limited',       'active'),
  (28, 25, 'SOW',          '2026-10-15', 12,  64000, false, 30, null, true,  'limited',       'active'),
  -- Ended
  (29, 18, 'Subscription', '2025-08-01', 12,  24000, false, 30, null, true,  'none',          'terminated'),
  (30, 12, 'Order Form',   '2025-06-01', 12, 198000, false, 60, null, true,  'limited',       'terminated');

insert into public.intake_requests
  (id, requester_team, tool_name, business_reason, estimated_annual_cost_usd, status, created_at) values
  ( 1, 'support',  'Replywren Assist',    'Draft answers to common tickets so agents reply faster.',             48000, 'in review', '2026-12-02 09:15+00'),
  ( 2, 'data',     'Tablefern Catalog',   'One place to look up what each data table means and who owns it.',    36000, 'approved',  '2026-11-10 14:30+00'),
  ( 3, 'growth',   'Mapledrift Surveys',  'Ask new customers why they signed up.',                                9600, 'approved',  '2026-11-18 10:05+00'),
  ( 4, 'people',   'Lanternby Learning',  'Security and compliance training for all employees.',                 22000, 'new',       '2026-12-21 08:40+00'),
  ( 5, 'platform', 'Cragmire Incidents',  'On-call schedules and incident timelines in one tool.',               41000, 'in review', '2026-12-08 16:20+00'),
  ( 6, 'growth',   'Glimmerpost Social',  'Schedule social media posts.',                                         7200, 'rejected',  '2026-10-27 11:00+00'),
  ( 7, 'security', 'Thornlock Phishing',  'Monthly phishing tests, needed for the next security audit.',         18500, 'new',       '2026-12-22 13:10+00'),
  ( 8, 'finance',  'Pennywhistle Close',  'Shorten the month-end close by matching transactions automatically.', 54000, 'in review', '2026-12-11 09:50+00'),
  ( 9, 'database', 'Querybriar Profiler', 'Find slow queries before customers notice them.',                     30000, 'new',       '2026-12-23 15:35+00'),
  (10, 'data',     'Oraclewisp Chat',     'General AI chat tool. Overlaps with a vendor we already pay for.',    65000, 'rejected',  '2026-11-24 12:25+00');

-- The rows above use fixed ids, so move each id counter past them.
select setval(pg_get_serial_sequence('public.vendors', 'id'),         (select max(id) from public.vendors));
select setval(pg_get_serial_sequence('public.contracts', 'id'),       (select max(id) from public.contracts));
select setval(pg_get_serial_sequence('public.intake_requests', 'id'), (select max(id) from public.intake_requests));
