// The real map behind a route. Loaded only when a map is on screen.
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { decode, spread, type Stop } from './guide'
import type { SceneKind } from './data'
import { shortPrice, type Hotel } from './hotelPrices'
import places from './places.json'
import roads from './roads.json'

export interface Place {
  kind: 'hospital' | 'hotel' | 'food' | 'fuel'
  name: string
  lat: number
  lon: number
  near: string
  km: number
}
export interface Road {
  line: string
  legs: { km: number; min: number }[]
}
export const roadOf = (d: SceneKind) => (roads as Partial<Record<SceneKind, Road>>)[d]
export const placesOf = (d: SceneKind) => (places as Partial<Record<SceneKind, Place[]>>)[d] ?? []

const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
export function drawRoute(box: HTMLElement, stops: Stop[], road?: Road) {
  // One finger scrolls the page on a phone; two fingers or the buttons move the map.
  const touch = matchMedia('(pointer: coarse)').matches
  const map = L.map(box, { scrollWheelZoom: false, dragging: !touch, zoomSnap: 0.5 })
  map.attributionControl.setPrefix(false)
  const street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: osm,
  })
  const terrain = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: osm + ', <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
  })
  street.addTo(map)
  const at = stops.map((s) => L.latLng(s.lat, s.lon))
  const line = road ? decode(road.line).map(([lat, lon]) => L.latLng(lat, lon)) : at
  L.polyline(line, { color: '#fff', weight: 8 }).addTo(map)
  L.polyline(line, { color: '#d6246e', weight: 4 }).addTo(map)
  map.fitBounds(L.latLngBounds([...at, ...line]), { padding: [34, 34], maxZoom: 12 })
  const pins = stops.map((s, i) =>
    L.marker(at[i], {
      title: s.name,
      icon: L.divIcon({
        className: 'pin' + (i === stops.length - 1 ? ' end' : ''),
        html: String(i + 1),
        iconSize: [28, 28],
      }),
    })
      .bindPopup(s.name)
      .addTo(map),
  )
  const place = () =>
    spread(at.map((p) => map.latLngToContainerPoint(p))).forEach((p, i) =>
      pins[i].setLatLng(map.containerPointToLatLng(L.point(p.x, p.y))),
    )
  place()
  map.on('zoomend', place)
  const extra = L.layerGroup().addTo(map)
  let me: L.CircleMarker | undefined
  const label = (text: string) => {
    const b = document.createElement('b')
    b.textContent = text
    return b
  }
  return {
    // Waits for a zoom that is still moving, which would otherwise fail on a removed map.
    remove: () => void setTimeout(() => map.remove(), 500),
    show(list: Place[]) {
      extra.clearLayers()
      for (const p of list)
        L.circleMarker([p.lat, p.lon], {
          radius: 7,
          color: '#fff',
          weight: 2,
          fillColor: '#005a63',
          fillOpacity: 1,
        })
          .bindPopup(label(p.name))
          .addTo(extra)
    },
    terrain(on: boolean) {
      ;(on ? street : terrain).remove()
      ;(on ? terrain : street).addTo(map)
    },
    here(lat: number, lon: number) {
      me?.remove()
      me = L.circleMarker([lat, lon], {
        radius: 9,
        color: '#fff',
        weight: 3,
        fillColor: '#1a73e8',
        fillOpacity: 1,
      })
        .bindPopup(label('You are here'))
        .addTo(map)
      map.fitBounds(L.latLngBounds([...at, L.latLng(lat, lon)]), { padding: [34, 34] })
    },
  }
}

/** Hotels as price labels. Tapping one tells the page which hotel it is. */
export function drawHotels(box: HTMLElement, list: Hotel[], onPick: (id: string) => void) {
  const map = L.map(box, {
    scrollWheelZoom: false,
    dragging: !matchMedia('(pointer: coarse)').matches,
    zoomSnap: 0.5,
  })
  map.attributionControl.setPrefix(false)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: osm }).addTo(map)
  map.fitBounds(L.latLngBounds(list.map((h) => L.latLng(h.lat, h.lon))), { padding: [56, 40], maxZoom: 14 })
  const pins = new Map(
    list.map((h) => {
      const price = h.offers[0]?.price
      const pin = L.marker([h.lat, h.lon], {
        title: h.name,
        icon: L.divIcon({
          className: 'tag' + (price ? '' : ' none'),
          html: price ? shortPrice(price) : '',
          iconSize: price ? [62, 30] : [18, 18],
        }),
        riseOnHover: true,
        zIndexOffset: price ? 100 : 0,
      })
        .on('click', () => onPick(h.id))
        .addTo(map)
      return [h.id, pin] as const
    }),
  )
  // Labels are twice as wide as they are high, so distances are measured on a stretched map.
  const apart = () => {
    const at = list.map((h) => map.latLngToContainerPoint([h.lat, h.lon]))
    spread(
      at.map((p) => ({ x: p.x, y: p.y * 2 })),
      66,
    ).forEach((p, i) => {
      // A hotel that is in view keeps its whole label in view.
      const { x: w, y: h } = map.getSize(),
        seen = at[i].x >= 0 && at[i].x <= w && at[i].y >= 0 && at[i].y <= h,
        x = seen ? Math.min(w - 34, Math.max(34, p.x)) : p.x,
        y = seen ? Math.min(h - 34, Math.max(18, p.y / 2)) : p.y / 2
      pins.get(list[i].id)!.setLatLng(map.containerPointToLatLng([x, y]))
    })
  }
  apart()
  map.on('zoomend', apart)
  return {
    remove: () => void setTimeout(() => map.remove(), 500),
    pick(id: string) {
      for (const [key, pin] of pins) {
        pin.getElement()?.classList.toggle('on', key === id)
        pin.setZIndexOffset(key === id ? 1000 : 100)
      }
    },
  }
}
