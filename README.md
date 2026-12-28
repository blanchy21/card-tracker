# Card tracker

Tracks what Premier League football cards actually sell for. A private project, at an early stage.

This repository holds code only. It contains no sales data, and sales data must never be added.

## Setup

Needs Node 24 or later.

    npm install
    cp .env.example .env.local

Put your own key from [The Card API](https://www.thecardapi.com) in `.env.local`.

## Stage 0: is there enough data?

    npm run stage0

Searches 15 cards over the last 30 days and prints how many sales each has. Results are held in memory and never saved.

- `npm run stage0 -- --summary` prints counts only

One run nearly fills the free plan's 2,000 sales a day, so on that plan it can run once a day.

## Checks

    npm run typecheck
    npm test
