# Procurement OS

A small, open-source tool for vendor contracts, renewals and spend, built on [Supabase](https://supabase.com).

> **Sample data, fictional company.** Northwind Cloud, its vendors, prices and contracts are all invented. Any similarity to a real vendor is a coincidence.

Work in progress. The Overview, Renewals, Contracts and Intake screens are ready; AI contract review comes next.

## Run it locally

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

## About the numbers

This tool covers software and service contracts. The usage-based cloud bill of the same fictional company is in a separate project, the [cloud spend review](https://namik-o.github.io/cloud-spend-review/). That project uses some real vendor names with invented prices; this one uses only invented names, so the two vendor lists do not match.
