export function getPasswordStrength(password) {
  if (!password) {
    return { score: 0, label: '', className: '' }
  }

  let score = 0
  if (password.length >= 6) score += 1
  if (password.length >= 10) score += 1
  if (/[A-Z]/.test(password)) score += 1
  if (/[0-9]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  if (score <= 2) {
    return { score, label: 'Weak', className: 'password-strength--weak' }
  }
  if (score <= 4) {
    return { score, label: 'Medium', className: 'password-strength--medium' }
  }
  return { score, label: 'Strong', className: 'password-strength--strong' }
}
