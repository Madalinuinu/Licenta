import { useEffect, useMemo, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'

const DEFAULT_CENTER = [45.6427, 25.5887] // Brașov
const BRASOV_BBOX = '45.55,25.45,45.75,25.75' // south,west,north,east

const redMarkerIcon = L.divIcon({
  className: 'dashboard-map-marker',
  html: '<span class="dashboard-map-marker__pin"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 36],
})

/** Locații cunoscute în Brașov — folosite când OSM nu returnează nimic */
const CURATED_BRASOV_VENUES = {
  fotbal: [
    { id: 'brasov-stadion-municipal', lat: 45.6427, lon: 25.5887, label: 'Stadionul Municipal, Brașov' },
    { id: 'brasov-stadion-tineretului', lat: 45.6582, lon: 25.6014, label: 'Stadionul Tineretului, Brașov' },
    { id: 'brasov-teren-sintetic-racadau', lat: 45.6358, lon: 25.6289, label: 'Teren sintetic Răcădău, Brașov' },
    { id: 'brasov-teren-trinity', lat: 45.6512, lon: 25.6123, label: 'Teren fotbal Trinity, Brașov' },
  ],
  football: [
    { id: 'brasov-stadion-municipal', lat: 45.6427, lon: 25.5887, label: 'Stadionul Municipal, Brașov' },
    { id: 'brasov-stadion-tineretului', lat: 45.6582, lon: 25.6014, label: 'Stadionul Tineretului, Brașov' },
  ],
  baschet: [
    { id: 'brasov-sala-sporturi', lat: 45.6531, lon: 25.6012, label: 'Sala Sporturilor, Brașov' },
    { id: 'brasov-basket-olympic', lat: 45.6498, lon: 25.5955, label: 'Teren baschet Olympic, Brașov' },
  ],
  basketball: [
    { id: 'brasov-sala-sporturi', lat: 45.6531, lon: 25.6012, label: 'Sala Sporturilor, Brașov' },
  ],
}

export default function LocationMapPicker({ sport, locationQuery, onMarkerSelect }) {
  const [markers, setMarkers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedSport = (sport || '').trim()
  const sportKey = selectedSport.toLowerCase()

  const curatedMarkers = useMemo(() => {
    const list = CURATED_BRASOV_VENUES[sportKey] ?? []
    const query = (locationQuery || '').trim().toLowerCase()
    if (!query) {
      return list
    }
    return list.filter((item) => item.label.toLowerCase().includes(query))
  }, [sportKey, locationQuery])

  useEffect(() => {
    if (!selectedSport) {
      setMarkers([])
      setError('')
      setIsLoading(false)
      return undefined
    }

    let cancelled = false

    async function loadMarkers() {
      setIsLoading(true)
      setError('')
      try {
        const fromOverpass = await fetchSportVenuesFromOverpass(sportKey)
        if (cancelled) {
          return
        }

        const merged = dedupeMarkers([...fromOverpass, ...curatedMarkers])
        setMarkers(merged)
      } catch {
        if (!cancelled) {
          setMarkers(dedupeMarkers(curatedMarkers))
          if (curatedMarkers.length === 0) {
            setError('Could not load map places right now.')
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadMarkers()
    return () => {
      cancelled = true
    }
  }, [selectedSport, sportKey, curatedMarkers])

  return (
    <div className="dashboard-mini-map">
      <MapContainer
        center={markers[0] ? [markers[0].lat, markers[0].lon] : DEFAULT_CENTER}
        zoom={markers.length ? 13 : 12}
        scrollWheelZoom
        className="dashboard-mini-map__leaflet"
      >
        <TileLayer attribution="" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <RecenterMap markers={markers} />
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lon]}
            icon={redMarkerIcon}
            eventHandlers={{
              click: () => onMarkerSelect(marker.label),
            }}
          />
        ))}
      </MapContainer>
      {!selectedSport && <p className="dashboard-mini-map__meta">Select a sport to see locations on the map.</p>}
      {selectedSport && isLoading && <p className="dashboard-mini-map__meta">Loading locations...</p>}
      {selectedSport && !isLoading && !error && markers.length > 0 && (
        <p className="dashboard-mini-map__meta">Click a red pin to auto-fill location.</p>
      )}
      {selectedSport && !isLoading && !error && markers.length === 0 && (
        <p className="dashboard-mini-map__meta">No locations found for this sport in Brasov.</p>
      )}
      {error && <p className="dashboard-mini-map__meta dashboard-mini-map__meta--error">{error}</p>}
    </div>
  )
}

function RecenterMap({ markers }) {
  const map = useMap()

  useEffect(() => {
    if (!markers.length) {
      map.setView(DEFAULT_CENTER, 12)
      return
    }
    if (markers.length === 1) {
      map.setView([markers[0].lat, markers[0].lon], 14)
      return
    }
    const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lon]))
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 })
  }, [map, markers])

  return null
}

function getOverpassSportFilter(sportKey) {
  const filters = {
    fotbal: ['"sport"="soccer"', '"sport"="football"', '"sport"="futsal"'],
    football: ['"sport"="soccer"', '"sport"="football"'],
    baschet: ['"sport"="basketball"', '"sport"="basketball;volleyball"'],
    basketball: ['"sport"="basketball"'],
  }
  return filters[sportKey] ?? [`"sport"="${sportKey}"`]
}

async function fetchSportVenuesFromOverpass(sportKey) {
  const sportFilters = getOverpassSportFilter(sportKey)
  const filterBlocks = sportFilters
    .map(
      (filter) => `
  node["leisure"="pitch"][${filter}](${BRASOV_BBOX});
  way["leisure"="pitch"][${filter}](${BRASOV_BBOX});
  node["leisure"="sports_centre"][${filter}](${BRASOV_BBOX});
  way["leisure"="sports_centre"][${filter}](${BRASOV_BBOX});
  node["leisure"="stadium"][${filter}](${BRASOV_BBOX});
  way["leisure"="stadium"][${filter}](${BRASOV_BBOX});`,
    )
    .join('\n')

  const query = `
[out:json][timeout:25];
(
${filterBlocks}
);
out center 25;
`

  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  })

  if (!response.ok) {
    throw new Error('Overpass request failed')
  }

  const payload = await response.json()
  return (payload.elements ?? [])
    .map((element) => {
      const lat = element.lat ?? element.center?.lat
      const lon = element.lon ?? element.center?.lon
      if (lat == null || lon == null) {
        return null
      }
      const name = element.tags?.name
      const label = name ? `${name}, Brașov` : `Sports venue, Brașov`
      return {
        id: `osm-${element.type}-${element.id}`,
        lat: Number(lat),
        lon: Number(lon),
        label,
      }
    })
    .filter(Boolean)
}

function dedupeMarkers(markers) {
  const seen = new Set()
  const result = []

  for (const marker of markers) {
    const key = `${marker.label.toLowerCase()}|${marker.lat.toFixed(4)}|${marker.lon.toFixed(4)}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(marker)
  }

  return result
}
