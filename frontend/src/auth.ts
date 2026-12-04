export const ADMIN_TOKEN_KEY = 'promptauction.adminToken'

const PUBLIC_PREFIXES = ['/watch', '/auth/login', '/entry-form']

export function getAdminToken(): string | null {
  return window.localStorage.getItem(ADMIN_TOKEN_KEY)
}

export function setAdminToken(token: string): void {
  window.localStorage.setItem(ADMIN_TOKEN_KEY, token)
}

export function clearAdminToken(): void {
  window.localStorage.removeItem(ADMIN_TOKEN_KEY)
}

/** Calls anyone may make: a 401 from one of them says nothing about the admin's login. */
export function isPublicRequest(url: string | undefined): boolean {
  return url !== undefined && PUBLIC_PREFIXES.some((prefix) => url.startsWith(prefix))
}
