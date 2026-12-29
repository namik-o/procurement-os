# Procurement OS

**See every vendor contract, never miss a notice deadline, and let AI read the small print while a person makes the decision.**

A fast-growing software company buys from new vendors every month. Contracts end up in different inboxes, some renew by themselves at a higher price, and nobody is sure which vendors can see customer data. Procurement OS puts vendors, contracts, renewals and new purchase requests in one place. Procurement sees what needs a decision and when, and finance sees what the company has committed to spend.

> **Sample data, fictional company.** Northwind Cloud, its vendors, prices and contracts are all invented. Any similarity to a real vendor is a coincidence. The demo date is fixed at 26 December 2026.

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

## Human in the loop

**AI suggests, a person approves.**

- Every term shows a confidence score and a quote from the contract, so it can be checked in seconds.
- Terms below 80% confidence are marked in amber. In live mode, a quote that is not really in the contract also gets a low score.
- The owner can correct any term. Nothing counts as final until they click "Approve terms", and the approval time is saved.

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
- **The numbers are checked.** One script recalculates every date and total. Another tests what visitors, other users and the owner may do.

Built with Supabase (Postgres, Row Level Security, Auth, Edge Functions), React, TypeScript and Tailwind CSS.

## What I would build next

- **Cloud bill review** with the open [FOCUS](https://focus.finops.org) format, to compare what is paid for with what is used
- **Approval steps** by amount and risk, for example security review before customer data is shared
- **Slack alerts** 60, 30 and 14 days before a notice deadline
- **Spend forecast** that includes planned renewals and price increases

## About the numbers

This tool covers software and service contracts. The usage-based cloud bill of the same fictional company is in a separate project, the [cloud spend review](https://namik-o.github.io/cloud-spend-review/). That project uses some real vendor names with invented prices; this one uses only invented names, so the two vendor lists do not match.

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
npm run build      # check the code and build the website
```

Run the two checks right after `db:reset`, because they expect the original sample data.

The demo date is fixed at 26 December 2026, so the renewals list always looks the same. The database uses ports 56320 to 56329, so it can run next to another Supabase project. Supabase Studio is at <http://127.0.0.1:56323>.

### Live AI mode (optional)

The function is in `supabase/functions/extract-terms`. Live mode sends the pasted text to an AI provider (Anthropic) and needs two secrets, stored in Supabase and never in the website: `AI_LIVE_MODE=true` and `ANTHROPIC_API_KEY`. Do not paste real contracts unless your company allows it.

## License

[MIT](LICENSE)
