import { useEffect, useMemo, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { VENUE_PRICING, classifyVenuePricing } from '../../utils/venuePricing.js'

const DEFAULT_CENTER = [45.6427, 25.5887] // Brașov
const BRASOV_BBOX = '45.55,25.45,45.75,25.75' // south,west,north,east

const redMarkerIcon = L.divIcon({
  className: 'dashboard-map-marker',
  html: '<span class="dashboard-map-marker__pin"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 36],
})

const blueMarkerIcon = L.divIcon({
  className: 'dashboard-map-marker',
  html: '<span class="dashboard-map-marker__pin dashboard-map-marker__pin--paid"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 36],
})

/** Locații cunoscute în Brașov — folosite când OSM nu returnează nimic */
export const CURATED_BRASOV_VENUES = {
  football: [
    { id: 'brasov-stadion-municipal', lat: 45.6427, lon: 25.5887, label: 'Stadionul Municipal, Brașov' },
    { id: 'brasov-stadion-tineretului', lat: 45.6582, lon: 25.6014, label: 'Stadionul Tineretului, Brașov' },
    { id: 'brasov-teren-racadau', lat: 45.6358, lon: 25.6289, label: 'Teren Sintetic Răcădău, Brașov' },
  ],
  basketball: [
    { id: 'brasov-sala-sporturilor', lat: 45.6531, lon: 25.6012, label: 'Sala Sporturilor Dumitru Popescu Colibași, Brașov' },
    { id: 'brasov-parc-sportiv', lat: 45.6462, lon: 25.6079, label: 'Parcul Sportiv Brașov' },
  ],
  volleyball: [
    { id: 'brasov-sala-sporturilor-volleyball', lat: 45.6531, lon: 25.6012, label: 'Sala Sporturilor Dumitru Popescu Colibași, Brașov' },
    { id: 'brasov-parc-sportiv-volleyball', lat: 45.6462, lon: 25.6079, label: 'Parcul Sportiv Brașov' },
  ],
  workout: [
    {
      id: 'brasov-workout-aleea-mercur',
      lat: 45.6397177,
      lon: 25.6394111,
      label: 'Calisthenics Park (Aleea Mercur 5), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-turnului-tractorul',
      lat: 45.666298,
      lon: 25.6120403,
      label: 'Parcul Tractorul - Street Workout (Str. Turnului 3), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-valea-cetatii',
      lat: 45.635225,
      lon: 25.607874,
      label: 'Răcădău Park - aparate fitness (Bd. Valea Cetății 13), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-craiter',
      lat: 45.6510026,
      lon: 25.6340947,
      label: 'Street Workout Park Craiter (Str. Crinului), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-workout-noua-darste',
      lat: 45.6131665,
      lon: 25.6464584,
      label: 'Calisthenics Park Noua-Dârste (Str. Murelor), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
  ],
  gym: [
    {
      id: 'brasov-drfit-star',
      lat: 45.6426,
      lon: 25.5907,
      label: 'Dr.FIT (Star Shopping Center, Str. Nicolae Bălcescu 62), Brașov',
    },
    {
      id: 'brasov-evolution-bartolomeu',
      lat: 45.6677,
      lon: 25.5742,
      label: 'Evolution Fitness (Str. Stadionului 2), Brașov',
    },
    {
      id: 'brasov-18gym-zizinului',
      lat: 45.6328,
      lon: 25.6257,
      label: '18GYM Zizinului (Str. Zizinului 128), Brașov',
    },
    {
      id: 'brasov-18gym-turnului',
      lat: 45.6708,
      lon: 25.6178,
      label: '18GYM Coresi (Str. Turnului 5), Brașov',
    },
  ],
  climbing: [
    {
      id: 'brasov-natural-high-climbing',
      lat: 45.6268,
      lon: 25.628,
      label: 'Natural High (Str. Panselelor 2, Metrom), Brașov',
      venuePricing: VENUE_PRICING.PAID,
    },
    {
      id: 'brasov-pietrele-lui-solomon-climbing',
      lat: 45.6362,
      lon: 25.5618,
      label: 'Pietrele lui Solomon - cățărare outdoor, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-canion-7-scari-climbing',
      lat: 45.5568,
      lon: 25.6709,
      label: 'Canionul 7 Scări - zonă outdoor climbing, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-tampa-outdoor-climbing',
      lat: 45.6412,
      lon: 25.6031,
      label: 'Tâmpa - zonă stâncă pentru cățărare, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
  ],
  swimming: [
    {
      id: 'brasov-swimming-paradisul-acvatic',
      lat: 45.6734175,
      lon: 25.5851193,
      label: 'Paradisul Acvatic (Bd. Griviței), Brașov',
      venuePricing: VENUE_PRICING.PAID,
    },
    {
      id: 'brasov-swimming-sala-sporturilor',
      lat: 45.6602764,
      lon: 25.6179581,
      label: 'Sala Sporturilor - bazin (Bd. Gării), Brașov',
      venuePricing: VENUE_PRICING.PAID,
    },
  ],
  running: [
    {
      id: 'brasov-running-titulescu',
      lat: 45.6461231,
      lon: 25.5920257,
      label: 'Parcul Nicolae Titulescu, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-running-sportiv-tractorul',
      lat: 45.6631673,
      lon: 25.6127313,
      label: 'Parcul Sportiv (Tractorul), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-running-lacul-noua',
      lat: 45.6137296,
      lon: 25.6392855,
      label: 'Lacul Noua - alei de alergare, Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
    {
      id: 'brasov-running-brediceanu',
      lat: 45.636807,
      lon: 25.5878293,
      label: 'Aleea Tiberiu Brediceanu (Sub Tâmpa), Brașov',
      venuePricing: VENUE_PRICING.FREE,
    },
  ],
}

export default function LocationMapPicker({ sport, locationQuery, onMarkerSelect, hideMeta = false }) {
  const [markers, setMarkers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedSport = (sport || '').trim()
  const sportKey = normalizeSportKey(selectedSport)

  const curatedMarkers = useMemo(() => {
    const list = CURATED_BRASOV_VENUES[sportKey] ?? []
    const query = (locationQuery || '').trim().toLowerCase()
    const enrichedList = list.map((item) => ({
      ...item,
      venuePricing: item.venuePricing ?? classifyVenuePricing({ label: item.label }),
    }))
    if (!query) {
      return enrichedList
    }
    return enrichedList.filter((item) => item.label.toLowerCase().includes(query))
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
      // Show curated locations immediately, then enrich with Overpass in background.
      const curatedNow = dedupeMarkers(curatedMarkers)
      if (curatedNow.length > 0) {
        setMarkers(curatedNow)
        setIsLoading(false)
      } else {
        setIsLoading(true)
      }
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
            icon={resolveMarkerPricing(sportKey, marker.venuePricing) === VENUE_PRICING.PAID ? blueMarkerIcon : redMarkerIcon}
            eventHandlers={{
              click: () =>
                onMarkerSelect({
                  ...marker,
                  venuePricing: resolveMarkerPricing(sportKey, marker.venuePricing),
                }),
            }}
          />
        ))}
      </MapContainer>
      {!hideMeta && !selectedSport && (
        <p className="dashboard-mini-map__meta">Select a sport to see locations on the map.</p>
      )}
      {!hideMeta && selectedSport && isLoading && markers.length === 0 && (
        <p className="dashboard-mini-map__meta">Loading locations...</p>
      )}
      {!hideMeta && selectedSport && !isLoading && !error && markers.length === 0 && (
        <p className="dashboard-mini-map__meta">No locations found for this sport in Brasov.</p>
      )}
      {!hideMeta && error && <p className="dashboard-mini-map__meta dashboard-mini-map__meta--error">{error}</p>}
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

async function fetchSportVenuesFromOverpass(sportKey) {
  if (sportKey === 'swimming') {
    // Keep swimming curated-only to avoid random map results.
    return []
  }

  const filterBlocks = buildOverpassQueryBlocks(sportKey)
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
      if (!isReliableVenue(element.tags)) {
        return null
      }
      const label = buildVenueLabel(element.tags)
      return {
        id: `osm-${element.type}-${element.id}`,
        lat: Number(lat),
        lon: Number(lon),
        label,
        venuePricing: classifyVenuePricing({ label, tags: element.tags }),
      }
    })
    .filter(Boolean)
}

function buildOverpassQueryBlocks(sportKey) {
  if (sportKey === 'workout') {
    return `
  node["leisure"="fitness_station"]["name"](${BRASOV_BBOX});
  way["leisure"="fitness_station"]["name"](${BRASOV_BBOX});
  node["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["sport"="fitness"]["name"](${BRASOV_BBOX});
  node["leisure"="sports_centre"]["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["leisure"="sports_centre"]["sport"="fitness"]["name"](${BRASOV_BBOX});`
  }

  if (sportKey === 'gym') {
    return `
  node["leisure"="fitness_centre"]["name"](${BRASOV_BBOX});
  way["leisure"="fitness_centre"]["name"](${BRASOV_BBOX});
  node["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["sport"="fitness"]["name"](${BRASOV_BBOX});
  node["club"="sport"]["sport"="fitness"]["name"](${BRASOV_BBOX});
  way["club"="sport"]["sport"="fitness"]["name"](${BRASOV_BBOX});`
  }

  if (sportKey === 'climbing') {
    return `
  node["sport"="climbing"]["name"](${BRASOV_BBOX});
  way["sport"="climbing"]["name"](${BRASOV_BBOX});
  node["sport"="bouldering"]["name"](${BRASOV_BBOX});
  way["sport"="bouldering"]["name"](${BRASOV_BBOX});
  node["leisure"="sports_centre"]["sport"="climbing"]["name"](${BRASOV_BBOX});
  way["leisure"="sports_centre"]["sport"="climbing"]["name"](${BRASOV_BBOX});
  node["natural"="cliff"]["name"](${BRASOV_BBOX});
  way["natural"="cliff"]["name"](${BRASOV_BBOX});`
  }

  if (sportKey === 'running') {
    return `
  node["leisure"="park"]["name"](${BRASOV_BBOX});
  way["leisure"="park"]["name"](${BRASOV_BBOX});
  node["leisure"="track"]["name"](${BRASOV_BBOX});
  way["leisure"="track"]["name"](${BRASOV_BBOX});
  node["route"="running"]["name"](${BRASOV_BBOX});
  way["route"="running"]["name"](${BRASOV_BBOX});`
  }

  const filters = {
    football: ['"sport"="soccer"', '"sport"="football"'],
    basketball: ['"sport"="basketball"'],
    volleyball: ['"sport"="volleyball"', '"sport"="beachvolleyball"'],
  }

  const sportFilters = filters[sportKey] ?? ['"leisure"="pitch"']
  return sportFilters
    .map(
      (filter) => `
  node["leisure"="pitch"][${filter}]["name"](${BRASOV_BBOX});
  way["leisure"="pitch"][${filter}]["name"](${BRASOV_BBOX});
  node["leisure"="sports_centre"][${filter}]["name"](${BRASOV_BBOX});
  way["leisure"="sports_centre"][${filter}]["name"](${BRASOV_BBOX});
  node["leisure"="stadium"][${filter}]["name"](${BRASOV_BBOX});
  way["leisure"="stadium"][${filter}]["name"](${BRASOV_BBOX});`,
    )
    .join('\n')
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

function normalizeSportKey(rawSport) {
  const key = (rawSport || '').trim().toLowerCase()
  const aliases = {
    fotbal: 'football',
    football: 'football',
    baschet: 'basketball',
    basketball: 'basketball',
    volei: 'volleyball',
    volleyball: 'volleyball',
    workout: 'workout',
    gym: 'gym',
    inot: 'swimming',
    înot: 'swimming',
    swimming: 'swimming',
    alergare: 'running',
    running: 'running',
    climbing: 'climbing',
    catarare: 'climbing',
    cățărare: 'climbing',
    escalada: 'climbing',
    escaladă: 'climbing',
  }
  return aliases[key] ?? key
}

function resolveMarkerPricing(sportKey, markerPricing) {
  if (sportKey === 'gym') {
    return VENUE_PRICING.PAID
  }
  if (sportKey === 'swimming') {
    return VENUE_PRICING.PAID
  }
  if (sportKey === 'workout' || sportKey === 'running') {
    return VENUE_PRICING.FREE
  }
  return markerPricing
}

function buildVenueLabel(tags) {
  const name = tags?.name?.trim()
  const street = tags?.['addr:street']?.trim()
  const houseNumber = tags?.['addr:housenumber']?.trim()
  const suburb = tags?.['addr:suburb']?.trim() || tags?.suburb?.trim()

  if (name && street && houseNumber) {
    return `${name}, ${street} ${houseNumber}, Brașov`
  }
  if (name && street) {
    return `${name}, ${street}, Brașov`
  }
  if (name && suburb) {
    return `${name}, ${suburb}, Brașov`
  }
  if (name) {
    return `${name}, Brașov`
  }
  if (street && houseNumber) {
    return `${street} ${houseNumber}, Brașov`
  }
  if (street) {
    return `${street}, Brașov`
  }
  if (suburb) {
    return `${suburb}, Brașov`
  }
  return 'Sports venue, Brașov'
}

function isReliableVenue(tags) {
  const name = tags?.name?.trim()
  if (!name) {
    return false
  }

  const sport = (tags?.sport || '').toLowerCase()
  const leisure = (tags?.leisure || '').toLowerCase()
  const natural = (tags?.natural || '').toLowerCase()

  if (leisure === 'pitch' || leisure === 'sports_centre' || leisure === 'stadium') {
    return true
  }
  if (leisure === 'fitness_station' || leisure === 'fitness_centre') {
    return true
  }
  if (sport === 'fitness' || sport === 'climbing' || sport === 'bouldering') {
    return true
  }
  return natural === 'cliff'
}
