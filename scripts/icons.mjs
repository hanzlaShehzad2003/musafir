// Draws the home screen icons from public/icon.svg before each build.
import { readFileSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
const svg = readFileSync('public/icon.svg', 'utf8')
for (const size of [192, 512]) {
  writeFileSync(
    `public/icon-${size}.png`,
    new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng(),
  )
}
