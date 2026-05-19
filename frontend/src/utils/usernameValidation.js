const USERNAME_PATTERN = /^[a-z][a-z0-9_.-]{2,29}$/
const RESERVED = new Set([
  'admin',
  'administrator',
  'root',
  'sportlink',
  'support',
  'help',
  'system',
  'null',
  'undefined',
])

export function normalizeUsername(value) {
  return value.trim().toLowerCase()
}

export function validateUsername(value) {
  const username = normalizeUsername(value)

  if (!USERNAME_PATTERN.test(username)) {
    return 'Username: 3-30 caractere, incepe cu litera, doar litere mici, cifre, . _ -'
  }

  if (RESERVED.has(username)) {
    return 'Acest username este rezervat.'
  }

  return ''
}
