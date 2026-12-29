import type { Profile } from '../types'

const KEY = 'navierr-credit-profile'

/** Return null when storage is unavailable, empty, or contains invalid profile data. */
export function loadProfile(): Profile | null {
  try {
    const value = localStorage.getItem(KEY)
    if (value === null) return null
    const data: unknown = JSON.parse(value)
    if (typeof data !== 'object' || data === null || !('staff' in data) || !Array.isArray(data.staff)) {
      return null
    }
    if (!data.staff.every((entry: unknown) =>
      typeof entry === 'object' && entry !== null &&
      'role' in entry && typeof entry.role === 'string' &&
      'name' in entry && typeof entry.name === 'string'
    )) return null
    return { staff: data.staff.map((entry: { role: string; name: string }) => ({ role: entry.role, name: entry.name })) }
  } catch {
    return null
  }
}

/** Return false if storage is unavailable or the profile cannot be saved. */
export function saveProfile(profile: Profile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}
