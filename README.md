# Procurement OS

A small, open-source tool for vendor contracts, renewals and spend, built on [Supabase](https://supabase.com).

> **Sample data, fictional company.** Northwind Cloud, its vendors, prices and contracts are all invented. Any similarity to a real vendor is a coincidence.

Work in progress. The database is ready; the app screens come next.

## Run the database locally

You need [Docker](https://www.docker.com/products/docker-desktop/), the [Supabase CLI](https://supabase.com/docs/guides/local-development) and Node.js 20 or newer.

```bash
npm run db:start   # start the local database (the first time takes a few minutes)
npm run db:reset   # rebuild all tables and sample data from scratch
npm run check      # check that every total and date agrees
npm run test:db    # check who can read and who can write
```

Then open Supabase Studio at <http://127.0.0.1:56323>.

The demo date is fixed at 26 December 2026, so the renewals list always looks the same. This project uses ports 56320 to 56329, so it can run next to another Supabase project.

## About the numbers

This tool covers software and service contracts. The usage-based cloud bill of the same fictional company is in a separate project, the [cloud spend review](https://namik-o.github.io/cloud-spend-review/). That project uses some real vendor names with invented prices; this one uses only invented names, so the two vendor lists do not match.
