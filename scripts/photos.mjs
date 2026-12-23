// Downloads the photos listed in src/photos.json from Wikimedia Commons into public/photos.
// Files that are already there are skipped. Run it with: npm run photos
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
const photos = JSON.parse(readFileSync('src/photos.json', 'utf8'))
mkdirSync('public/photos', { recursive: true })
const address = (file, width) => {
  const name = file.replaceAll(' ', '_')
  const hash = createHash('md5').update(name).digest('hex')
  const safe = encodeURIComponent(name)
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${hash[0]}/${hash.slice(0, 2)}/${safe}/${width}px-${safe}`
}
async function download(file, width) {
  for (let tries = 0; tries < 6; tries++) {
    const r = await fetch(address(file, width), {
      headers: { 'User-Agent': 'Musafir/2.0 (https://github.com/hanzlaShehzad2003/musafir)' },
    })
    if (r.ok) return Buffer.from(await r.arrayBuffer())
    if (r.status !== 429 && r.status < 500) return null
    await wait(Number(r.headers.get('retry-after')) || 15)
  }
  return null
}
let missing = 0
for (const { id, file, widths = [500, 1280] } of photos)
  for (const width of widths) {
    const to = `public/photos/${id}-${width}.jpg`
    if (existsSync(to)) continue
    // A photo smaller than the size asked for has no larger copy, so take the next size down.
    let data = null
    for (const w of [1920, 1280, 960, 500].filter((w) => w <= width))
      if ((data = await download(file, w))) break
    if (data?.[0] === 0xff && data[1] === 0xd8) {
      writeFileSync(to, data)
      console.log(to, Math.round(data.length / 1024) + ' KB')
    } else {
      missing++
      console.error('Could not download', to)
    }
    await wait(2)
  }
process.exitCode = missing ? 1 : 0
