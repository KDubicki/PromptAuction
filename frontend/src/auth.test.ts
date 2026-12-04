import { describe, expect, it } from 'vitest'

import { ADMIN_TOKEN_KEY, clearAdminToken, getAdminToken, isPublicRequest, setAdminToken } from './auth'

describe('admin token', () => {
  it('stores, reads and clears the token', () => {
    expect(getAdminToken()).toBeNull()
    setAdminToken('abc')
    expect(getAdminToken()).toBe('abc')
    expect(window.localStorage.getItem(ADMIN_TOKEN_KEY)).toBe('abc')
    clearAdminToken()
    expect(getAdminToken()).toBeNull()
  })
})

describe('isPublicRequest', () => {
  it('is true for the calls that need no login', () => {
    expect(isPublicRequest('/watch/abc/bids')).toBe(true)
    expect(isPublicRequest('/watch/abc')).toBe(true)
    expect(isPublicRequest('/auth/login')).toBe(true)
    expect(isPublicRequest('/entry-form')).toBe(true)
  })

  it('is false for admin calls and a missing url', () => {
    expect(isPublicRequest('/game-sessions')).toBe(false)
    expect(isPublicRequest('/auth/me')).toBe(false)
    expect(isPublicRequest(undefined)).toBe(false)
  })
})
