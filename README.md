# Musafir

**[Open the live app](https://musafir-topaz-alpha.vercel.app)**

**Musafir** (مسافر, "traveller") is a mobile-first web app for planning and booking group trips. Pick a destination, dates and budget, compare packages, vote as a group, send a booking request and split the costs.

Built as a semester project with React, TypeScript, Vite and a Vercel serverless function. The agencies, prices, ratings and reviews are samples, and no payment is taken.

## Features

- **Search** by destination, dates, group size and budget, with warnings for over-budget, too-short or off-season trips
- **Compare** up to three packages side by side
- **Vote** as a group, on one phone or on everyone's own phone through an invite link
- **Booking requests** with a demo agency desk that confirms or declines them
- **Shared costs** with the fewest payments needed to settle up
- **Works offline** and installs to the home screen

## Run it

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. The page updates as soon as you save a file.

```bash
npm test        # tests for search, voting and cost splitting
npm run build   # production build in dist/
```

## Where to change things

| To change                                         | Edit                                            |
| ------------------------------------------------- | ----------------------------------------------- |
| Destinations, agencies, packages, prices, reviews | `src/data.ts`                                   |
| Colours                                           | The `:root` lines at the top of `src/style.css` |
| Starting budget, dates and group size             | `defaultSearch` in `src/store.ts`               |
| Budget slider limits                              | `Explore` in `src/Explore.tsx`                  |
| How packages are ranked                           | `fit` in `src/logic.ts`                         |
| How costs are split and settled                   | `split` and `settle` in `src/logic.ts`          |
| Welcome screen text                               | `Welcome` in `src/App.tsx`                      |
| Voting, booking and costs screens                 | `src/Trips.tsx`                                 |
| Profile and agency desk                           | `src/You.tsx`                                   |
| Drawings                                          | `src/Scene.tsx`                                 |

## How it works

Trips are saved in the browser. A trip is a flat list of fields (`v:<person>` for a vote, `x:<id>` for a cost), so two people changing different things at the same moment never overwrite each other. Changes made offline are kept and sent later.

When a trip is shared, `api/trip.js` stores it in Redis. Anyone who has the invite link can edit that trip. There are no accounts or passwords. Shared trips are deleted after 180 days without a change.

## Deploy

Import the repository in [Vercel](https://vercel.com/new) and keep the default settings. For invite links, open the project's **Storage** tab, add **Upstash for Redis**, connect it and redeploy. Without it the app still works on one phone.
