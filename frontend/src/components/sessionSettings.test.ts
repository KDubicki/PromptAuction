import { describe, expect, it } from 'vitest'

import { estimateCalls } from './sessionSettings'

const settings = { budget: 1000, lots_count: 12, max_rounds: 10 }

describe('estimateCalls', () => {
  it('asks every agent in the first round of a lot and all but the leader after it', () => {
    expect(estimateCalls(10, settings)).toEqual({ typical: 12 * (10 + 9 * 2), most: 12 * (10 + 9 * 9) })
  })

  it('takes no more rounds than a lot allows', () => {
    expect(estimateCalls(4, { ...settings, max_rounds: 1 })).toEqual({ typical: 48, most: 48 })
    expect(estimateCalls(4, { ...settings, max_rounds: 2 })).toEqual({ typical: 12 * 7, most: 12 * 7 })
  })

  it('asks a lone agent once per lot, since it then leads with nobody left to ask', () => {
    expect(estimateCalls(1, settings)).toEqual({ typical: 12, most: 12 })
  })

  it('makes no calls without agents', () => {
    expect(estimateCalls(0, settings)).toEqual({ typical: 0, most: 0 })
  })
})
