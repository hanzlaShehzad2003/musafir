// Writes what the API needs from the app's data: the packages the AI assistant may recommend, and the stops hotels are searched around.
import { writeFileSync } from 'node:fs'
import { loadTs } from './load-ts.mjs'
const { packages, destinations } = await loadTs('./src/data.ts')
const { guides } = await loadTs('./src/guide.ts')
const stops = Object.fromEntries(Object.entries(guides).map(([id, g]) => [id, g.stops]))
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const catalog = {
  destinations: destinations.map((d) => ({
    id: d.id,
    name: d.name,
    region: d.region,
    about: d.line,
    goodMonths: d.months.length === 12 ? 'all year' : d.months.map((m) => months[m]).join(' '),
  })),
  packages: packages.map((p) => ({
    id: p.id,
    destination: p.dest,
    title: p.title,
    nights: p.nights,
    rupeesPerPerson: p.price,
    rating: p.rating,
    maxGroup: p.maxGroup,
    travel: p.travel,
  })),
}
writeFileSync(
  'api/_catalog.js',
  '// Made by scripts/catalog.mjs from src/data.ts and src/guide.ts. Change the data there, not here.\nexport default ' +
    JSON.stringify(catalog) +
    '\nexport const stops = ' +
    JSON.stringify(stops) +
    '\n',
)
