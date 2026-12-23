import { useState } from 'react'
import type { SceneKind } from './data'
import list from './photos.json'

export interface PhotoInfo {
  id: string
  dest: string
  caption: string
  by: string
  licence: string
  file: string
  widths?: number[]
}
export const photos: PhotoInfo[] = list
export const photosOf = (dest: SceneKind) => photos.filter((p) => p.dest === dest)
export const sourcePage = (p: PhotoInfo) =>
  'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.file.replaceAll(' ', '_'))
export const licencePage = (p: PhotoInfo) =>
  `https://creativecommons.org/licenses/by-sa/${p.licence.split(' ').pop()}/`
const src = (p: PhotoInfo, w: number) => `/photos/${p.id}-${w}.jpg`

/** One photo. The browser picks the small or large file from `sizes`, the width it is shown at. */
export function Photo({
  photo,
  sizes = '480px',
  alt = '',
  eager = false,
}: {
  photo: PhotoInfo
  sizes?: string
  alt?: string
  eager?: boolean
}) {
  const [gone, setGone] = useState(false)
  if (gone) return <span className="photo" role={alt ? 'img' : undefined} aria-label={alt || undefined} />
  return (
    <img
      className="photo"
      src={src(photo, 1280)}
      srcSet={(photo.widths ?? [500, 1280]).map((w) => `${src(photo, w)} ${w}w`).join(', ')}
      sizes={sizes}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setGone(true)}
    />
  )
}
/** The main photo of a destination. */
export const Cover = ({ dest, sizes, eager }: { dest: SceneKind; sizes?: string; eager?: boolean }) => (
  <Photo key={dest} photo={photosOf(dest)[0]} sizes={sizes} eager={eager} />
)

/** Photos to swipe through, with the photographer named on each. */
export function Gallery({ dest }: { dest: SceneKind }) {
  const all = photosOf(dest)
  const [at, setAt] = useState(0)
  return (
    <div className="gallery" role="group" aria-label="Photos">
      <div
        className="slides"
        tabIndex={0}
        aria-label="Swipe for more photos"
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {all.map((p, i) => (
          <figure key={p.id}>
            <Photo photo={p} alt={p.caption} eager={i === 0} sizes="(max-width: 480px) 160vw, 760px" />
            <figcaption>
              <b>{p.caption}</b>
              <span>Photo by {p.by}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <span className="dots" aria-hidden="true">
        {all.map((p, i) => (
          <i key={p.id} className={i === at ? 'on' : ''} />
        ))}
      </span>
    </div>
  )
}

/** The window shape used for small photos. */
export const ArchDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <clipPath id="arch" clipPathUnits="objectBoundingBox">
      <path d="M0 1V.34C0 .2 .15 .23 .2 .15C.26 .06 .4 .08 .5 0C.6 .08 .74 .06 .8 .15C.85 .23 1 .2 1 .34V1Z" />
    </clipPath>
  </svg>
)
