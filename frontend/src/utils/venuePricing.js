export const VENUE_PRICING = {
  FREE: 'free',
  PAID: 'paid',
}

const PAID_KEYWORDS = [
  'sala',
  'sală',
  'balon',
  'indoor',
  'sports hall',
  'sport hall',
  'sport center',
  'sports center',
  'arena',
  'club',
]

const FREE_KEYWORDS = ['parc', 'park', 'stadion', 'stadium', 'teren public', 'public']

export function classifyVenuePricing({ label = '', tags = null } = {}) {
  const normalizedLabel = normalize(label)
  const normalizedTags = normalizeTags(tags)

  if (hasPaidSignal(normalizedLabel, normalizedTags)) {
    return VENUE_PRICING.PAID
  }

  if (hasFreeSignal(normalizedLabel, normalizedTags)) {
    return VENUE_PRICING.FREE
  }

  // Default to free for unknown places so public outdoor venues stay visible as free.
  return VENUE_PRICING.FREE
}

export function classifyVenuePricingFromLocation(location) {
  return classifyVenuePricing({ label: location })
}

export function getVenuePricingLabel(pricing) {
  return pricing === VENUE_PRICING.PAID ? 'Paid' : 'Free'
}

function hasPaidSignal(label, tags) {
  if (!label && !tags) {
    return false
  }

  if (includesAny(label, PAID_KEYWORDS)) {
    return true
  }

  const fee = tags.fee
  if (fee === 'yes' || fee === 'paid') {
    return true
  }

  const access = tags.access
  if (access === 'private' || access === 'customers' || access === 'members') {
    return true
  }

  if (tags.indoor === 'yes') {
    return true
  }

  if (tags.building === 'sports_hall' || tags.leisure === 'sports_centre') {
    return true
  }

  return false
}

function hasFreeSignal(label, tags) {
  if (includesAny(label, FREE_KEYWORDS)) {
    return true
  }

  if (tags.access === 'public' || tags.fee === 'no') {
    return true
  }

  if (tags.leisure === 'pitch' || tags.leisure === 'stadium') {
    return true
  }

  return false
}

function includesAny(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword))
}

function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

function normalizeTags(tags) {
  if (!tags || typeof tags !== 'object') {
    return {}
  }

  const normalized = {}
  for (const [key, value] of Object.entries(tags)) {
    normalized[key.toLowerCase()] = normalize(value)
  }
  return normalized
}
