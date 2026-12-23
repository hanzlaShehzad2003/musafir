// Writes the short list of packages that the AI assistant is allowed to recommend.
import { writeFileSync } from 'node:fs'
import { loadTs } from './load-ts.mjs'
const { packages, destinations } = await loadTs('./src/data.ts')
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
  '// Made by scripts/catalog.mjs from src/data.ts. Change the data there, not here.\nexport default ' +
    JSON.stringify(catalog) +
    '\n',
)
