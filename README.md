# Procurement OS

**See every vendor contract, never miss a notice deadline, and let AI read the small print while a person makes the decision.**

**[Open the live demo](https://procurement-os-delta.vercel.app)**. No sign-in needed: visitors can look at everything, and only the owner can change it.

A fast-growing software company buys from new vendors every month. Contracts end up in different inboxes, some renew by themselves at a higher price, and nobody is sure which vendors can see customer data. Procurement OS puts vendors, contracts, renewals and new purchase requests in one place. Procurement sees what needs a decision and when, and finance sees what the company has committed to spend.

> **Sample data, fictional company.** Northwind Cloud, its contracts, prices and usage are all invented, and so are its vendors, except AWS and Google Cloud on the cloud bill. Nothing here shows what those two really charge. The demo date is fixed at 26 December 2026.

![Overview: total annual spend, active contracts, decisions needed, spend by category and the next deadlines](docs/screenshots/overview.png)

## What it does

### Renewals: act before the deadline, not after

The date that matters is not the renewal date. It is the last day to give notice. The list is sorted by that date, shows missed deadlines first, and says what happens if nobody acts.

![Renewals sorted by notice deadline, with a missed deadline at the top](docs/screenshots/renewals.png)

### Contracts: find the risky ones

Search and filter by category, risk, auto-renewal and data processing agreement (DPA). Vendors that can see data without a signed DPA are marked.

![Contracts table with search and filters](docs/screenshots/contracts.png)

### Intake: ask before buying

Teams say what they need, why, and what it costs. Procurement can check for overlap, risk and price before any money is spent.

![Intake form and the list of requests](docs/screenshots/intake.png)

### AI review: read the key terms in a contract

AI suggests five terms: auto-renewal, notice period, price increase cap, use of our data to train AI, and liability cap. Each one comes with the words it was read from.

![AI review with one unclear term marked in amber](docs/screenshots/ai-review.png)

### Cloud bill: pay only for what is used

One month of AWS and Google Cloud costs in [FOCUS](https://focus.finops.org), the open format that gives every provider's bill the same columns. The app looks for commitments nobody used, servers that are idle or too big, steady use at full price, and costs without an owner. Each finding shows its evidence and an estimated saving. A person decides: reduce, keep or investigate.

A bill shows what was charged, not how busy a server was. So the app combines it with a second file from monitoring.

![Cloud bill with findings, estimated savings and decisions](docs/screenshots/cloud-bill.png)

### Reports: answers with the SQL behind them

Eight ready reports, for example auto-renewal without a price cap, data access without a DPA, and notice deadlines by month. Each shows its result, the SQL that produced it, and a CSV download.

![A report with its result and SQL](docs/screenshots/reports.png)

## Human in the loop

**AI suggests, a person approves.**

- Every term shows a confidence score and a quote from the contract, so it can be checked in seconds.
- Terms below 80% confidence are marked in amber. In live mode, a quote that is not really in the contract also gets a low score.
- The owner can correct any term. Nothing counts as final until they click "Approve terms", and the approval time is saved.
- The cloud bill works the same way. Its findings come from fixed rules, not AI, and a saving only counts as agreed when the owner chooses "Reduce".

The public demo uses three sample contracts with answers prepared in advance, so it calls no AI and costs nothing. Live mode is built for the signed-in owner only. It has been tested with a stand-in for the AI service, not yet with a real one.

## How it works

```mermaid
flowchart LR
    visitor([Visitor]) -- reads --> app[Web app]
    owner([Owner, signed in]) -- edits and approves --> app
    app --> rules{Access rules}
    rules --> db[(Supabase database)]
    app -- contract text --> fn[AI review function]
    fn -- suggested terms --> rules
    fn -. live mode, owner only .-> ai[AI service]
```

```mermaid
erDiagram
    vendors ||--o{ contracts : signs
    contracts ||--o{ contract_terms_extracted : "terms read by AI"
    contracts ||--o| sample_contracts : "demo text"
    cloud_bill_lines }o--o| server_usage : "how busy"
    cloud_bill_lines ||--o{ cloud_decisions : "findings decided"
    intake_requests {
        text tool_name
        text status
    }
    contracts {
        date renewal_date "calculated"
        date notice_deadline "calculated"
        numeric annual_value_usd
    }
    contract_terms_extracted {
        numeric confidence
        boolean approved_by_human
    }
```

- **Dates cannot disagree.** The database calculates the renewal date and the notice deadline from the contract itself.
- **Security is in the database, not only on the screen.** Anyone can read the sample data. Only a listed owner can change it, and new sign-ups are off.
- **The numbers are checked.** One script recalculates every date, total and saving. Another tests what visitors, other users and the owner may do.

Built with Supabase (Postgres, Row Level Security, Auth, Edge Functions), React, TypeScript and Tailwind CSS.

## What I would build next

- **Monthly bill import** straight from the cloud providers, with a check that agreed savings really happened
- **Approval steps** by amount and risk, for example security review before customer data is shared
- **Slack alerts** 60, 30 and 14 days before a notice deadline
- **Spend forecast** that includes planned renewals and price increases

## About the numbers

- **Two kinds of spend.** The total on the Overview screen is software and service contracts for a year. The cloud bill is separate: one month, billed by use.
- **Real names, invented numbers.** AWS and Google Cloud are real companies, because the FOCUS format is easier to follow with real services. Their prices and usage here are invented. All other vendors are fictional.
- **How savings are estimated.** Oversized servers are halved only if processor and memory both stayed below 40%. New commitments cover 80% of the quietest day, after leaving out servers that are idle or oversized, so no saving is counted twice. Savings are upper limits: an unused commitment only pays off if other work can move onto it.
- **Same company, another project.** The bills in [`data`](data) are the AWS and Google Cloud part of my [cloud spend review](https://namik-o.github.io/cloud-spend-review/) for November 2026. That project looks at three months, so its commitment savings differ a little. Its software vendors are also different.

## Run it on your computer

You need [Docker](https://www.docker.com/products/docker-desktop/), the [Supabase CLI](https://supabase.com/docs/guides/local-development) and Node.js 22 or newer.

```bash
npm install
npm run db:start   # start the local database (the first time takes a few minutes)
npm run env        # save the local address and public key in .env.local
npm run dev        # start the app
```

Then open <http://127.0.0.1:5173>. Everyone can look at the data, but only an owner can change it. To sign in as an owner:

```bash
npm run owner -- you@example.com
```

Enter the same address under "Owner sign-in". No real email is sent: the sign-in link appears in the local inbox at <http://127.0.0.1:56324>.

Other commands:

```bash
npm run db:reset   # rebuild the sample data from scratch (this also removes local owners)
npm run check      # check that every total and date in the sample data agrees
npm run test:db    # check who can read and who can write
npm run seed:cloud # rebuild the cloud bill data after changing a file in /data
npm run build      # check the code and build the website
```

Run the two checks right after `db:reset`, because they expect the original sample data.

The demo date is fixed at 26 December 2026, so the renewals list always looks the same. The database uses ports 56320 to 56329, so it can run next to another Supabase project. Supabase Studio is at <http://127.0.0.1:56323>.

### Add your own report

Every database view whose name starts with `report_` appears on the Reports screen by itself. Run this in the SQL editor of Supabase Studio, with your own query:

```sql
create view public.report_vendors_by_risk with (security_invoker = true) as
select risk_level, count(*) as vendors
from public.vendors
group by risk_level;

comment on view public.report_vendors_by_risk is 'Vendors by risk
How many vendors are in each risk level?';

grant select on public.report_vendors_by_risk to anon, authenticated;
```

The first line of the comment is the title, the rest is the description. A column that ends in `_usd` is shown as money, and one that ends in `_pct` as percent. Reports are public. To keep a new report after `db:reset`, save the same SQL as a file in `supabase/migrations`.

### Live AI mode (optional)

The function is in `supabase/functions/extract-terms`. Live mode sends the pasted text to an AI provider (Anthropic) and needs two secrets, stored in Supabase and never in the website: `AI_LIVE_MODE=true` and `ANTHROPIC_API_KEY`. Do not paste real contracts unless your company allows it.

## License

[MIT](LICENSE)
