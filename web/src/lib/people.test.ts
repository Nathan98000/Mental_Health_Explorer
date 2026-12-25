import { describe, expect, it } from 'vitest'
import { figuresOutOf100 } from './people'

describe('figuresOutOf100', () => {
  it('rounds to whole figures', () => {
    expect([0.1484, 0.0586, 0.0265, 0.5221, 0.0188].map(figuresOutOf100)).toEqual([15, 6, 3, 52, 2])
  })
  it('never draws none for a share above zero or all for one below 100%', () => {
    expect([0, 0.002, 0.998, 1].map(figuresOutOf100)).toEqual([0, 1, 99, 100])
  })
})
