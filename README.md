# Excess Baggage Calculator

A phone-first app that compares what seven airlines charge for extra checked baggage between 20 cities.

Address: https://excessbaggage.malgordon.com

- **Airlines**: fees for your route and weight, cheapest first, before flying or at the airport.
- **Split trip**: whether two tickets would make the bag cheaper.
- **Anywhere**: where your extra weight costs least from your city.

## How it works
- `public/`: the app (no framework, no build step). `fares.js` has every fee rule, `app.js` draws the screens, `sw.js` lets it open without signal.
- `src/worker.js`: Cloudflare Worker. Serves the app with security headers and adds Google Analytics when `GA_ID` is set.
- Shared links look like `/?from=PER&to=LHR&kg=20&pay=airport`.

## Updating fees
Edit the airline's rule in `public/fares.js`, then the "Fees read" date in `public/index.html`. Fees were last read on 27 December 2026.

## Set up (once)
1. Cloudflare dashboard > Workers & Pages > Create > import this repository, with the project name `excess-baggage-calculator`. Every push to `main` then deploys (`npx wrangler deploy`), and `wrangler.toml` creates the subdomain.
2. On the Worker: Settings > Variables and secrets, add `GA_ID` as a secret.

## Analytics events
`calculate_fee` (one second after the last change), `check_airline_fee`, `add_quote` and `select_view`. Quote amounts are never sent.

## Develop
`npm install`, then `npm run dev`. `npm test` checks the fee rules. `npm run e2e` checks the app on phone and desktop sizes (needs Playwright). `node tools/images.mjs` redraws the icons and share image.

## Credits
Type is Overpass (SIL Open Font License, `public/fonts/LICENSE.txt`).
