# Musafir

**[Open the live app](https://musafir-topaz-alpha.vercel.app)**

**Musafir** (مسافر, "traveller") is a mobile-first web app for planning and booking group trips. Pick a destination, dates and budget, compare packages, vote as a group, send a booking request and split the costs.

Built as a semester project with React, TypeScript, Vite and a Vercel serverless function. The agencies, prices, ratings and reviews are samples, and no payment is taken.

## Features

- **Accounts**: sign up, log in, change password, delete account, with trips saved across devices, or use it as a guest
- **AI trip assistant**: describe the trip in English, Urdu or Roman Urdu and get matching packages. It can only recommend packages that exist, and a built-in matcher answers when the AI is off
- **Real maps**: the actual road with distance and driving time, terrain view, your location, and hospitals, hotels, food and fuel near each stop
- **Live hotel prices**: real hotels and room prices from Booking.com, Agoda, Expedia and others for your dates, in rupees, as a list and on a map
- **Weather along the road**: conditions at every stop right now, with warnings for snow, ice, fog and storms
- **Travel tools**: live lira and manat rates, emergency numbers to tap, calendar export and WhatsApp invites
- **Search and match score**: every package gets a score out of 100 for budget, dates, season, group size and rating, and shows how it was worked out
- **Compare and save**: line up three packages side by side, or save them for later
- **Group vote**: on one phone, or on everyone's own phone through an invite link
- **Booking requests**: with a demo agency desk that confirms or declines them
- **Real photos** of every destination in a swipeable gallery, with the photographer credited
- **Trip plan**: countdown, dated day-by-day plan, the route on a real map and live weather for the trip dates
- **Packing list**: suggested for the destination, with each item given to a person
- **Shared costs**: categories, who paid what, and the fewest payments needed to settle up
- **Trip sheet**: a clean page to print or save as PDF
- **Dark mode, offline use** and install to the home screen

To see it all quickly, open **You** and tap **Load demo trips**.

## Run it

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. The page updates as soon as you save a file.

```bash
npm test        # tests for matching, voting, costs, routes and dates
npm run build   # production build in dist/
```

## Where to change things

| To change                                         | Edit                                                    |
| ------------------------------------------------- | ------------------------------------------------------- |
| Destinations, agencies, packages, prices, reviews | `src/data.ts`                                           |
| Colours                                           | The `:root` lines at the top of `src/style.css`         |
| Starting budget, dates and group size             | `defaultSearch` in `src/store.ts`                       |
| Budget slider limits                              | `Explore` in `src/Explore.tsx`                          |
| How packages are ranked                           | `fit` in `src/logic.ts`                                 |
| How costs are split and settled                   | `split` and `settle` in `src/logic.ts`                  |
| Sign up and log in                                | `src/Welcome.tsx`, `src/account.ts`, `api/account.js`   |
| Welcome screen text                               | `src/Welcome.tsx`                                       |
| Voting, booking and costs screens                 | `src/Trips.tsx`                                         |
| Profile and agency desk                           | `src/You.tsx`                                           |
| Photos and their credits                          | `src/photos.json`, then `npm run photos`                |
| Photo sizes, gallery                              | `src/Photo.tsx`                                         |
| Map                                               | `src/RouteMap.tsx`, `src/map.ts`                        |
| Roads and nearby places                           | Stops in `src/guide.ts`, then `npm run mapdata`         |
| AI assistant                                      | `api/assistant.js`, `src/Ask.tsx`, `src/assistant.ts`   |
| Live hotels, towns searched                       | `api/hotels.js`, `src/Hotels.tsx`, `src/hotelPrices.ts` |
| Weather along the road                            | `src/RoadWeather.tsx`, `roadAdvice` in `src/guide.ts`   |
| Currency, emergency numbers, calendar             | `src/Extras.tsx`                                        |
| Routes, weather and packing suggestions           | `src/guide.ts`                                          |
| Plan tab and trip sheet                           | `src/Plan.tsx`                                          |
| Demo trips                                        | `src/demo.ts`                                           |

## How it works

```mermaid
flowchart LR
  UI[React screens] --> Logic[logic.ts<br/>match, vote, split, settle]
  UI --> Store[store.ts]
  Store --> Local[(Browser storage)]
  Store -- changed fields only --> API[api/trip.js, api/account.js<br/>Vercel functions]
  API --> Redis[(Upstash Redis)]
  UI --> AI[api/assistant.js] --> LLM[AI model]
  UI --> Hotels[api/hotels.js] --> Sites[Xotelo<br/>booking site prices]
  UI --> Weather[Open-Meteo<br/>weather API]
```

Trips are saved in the browser. A trip is a flat list of fields (`v:<person>` for a vote, `x:<id>` for a cost), so two people changing different things at the same moment never overwrite each other. Changes made offline are kept and sent later.

When a trip is shared, `api/trip.js` stores it in Redis. Anyone who has the invite link can edit that trip. Shared trips are deleted after 180 days without a change.

### Accounts and security

- Passwords are never stored, only a salted scrypt hash of each one
- The session is a random code in an `HttpOnly`, `SameSite` cookie. The database holds only its hash, and it ends after 30 days
- Login tries are limited, and a wrong email gives the same answer as a wrong password
- Changing the password logs out every other device
- Emails are not verified and there is no password reset yet, because both need an email service

`npm run dev` runs the same API on your computer with a small file database in `.data/`, so accounts and invite links work without any setup.

### Turn on the AI assistant

1. Make a free key at [console.groq.com](https://console.groq.com).
2. On Vercel, add it as `AI_API_KEY` under **Settings > Environment Variables**, then redeploy.
3. On your computer, copy `.env.example` to `.env.local` and put the key there.

The key stays on the server and never reaches the browser. Any service with an OpenAI-style API works by setting `AI_BASE_URL` and `AI_MODEL`.

## Deploy

Import the repository in [Vercel](https://vercel.com/new) and keep the default settings. For accounts and invite links, open the project's **Storage** tab, add **Upstash for Redis**, connect it and redeploy. Without it people can still use the app as guests on one phone.

## Credits

Photos are from [Wikimedia Commons](https://commons.wikimedia.org), resized for the app. Each photographer, licence and source file is listed in [`src/photos.json`](src/photos.json) and in the app under **You > Photo credits**. They keep their Creative Commons licences.

Hotel names, ratings and prices come from Tripadvisor and booking sites through [Xotelo](https://xotelo.com), a free service that is not run by Tripadvisor. Weather data by [Open-Meteo](https://open-meteo.com/). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, drawn with [Leaflet](https://leafletjs.com). Terrain by [OpenTopoMap](https://opentopomap.org) (CC-BY-SA). Roads worked out by [OSRM](https://project-osrm.org). [Rates By Exchange Rate API](https://www.exchangerate-api.com).
