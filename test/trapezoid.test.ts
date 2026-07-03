import { describe, it, expect } from 'vitest'

import { isTaperActive, trapezoidPath } from '../src/trapezoid'

describe('trapezoidPath', () => {
  it('emits the skirt path when the base sits on the plot floor', () => {
    expect(trapezoidPath({ x: 100, y: 20, width: 40, height: 180 }, 0.06, 200)).toEqual([
      ['M', 102.4, 20],
      ['L', 137.6, 20],
      ['L', 140, 200],
      ['L', 140, 204],
      ['L', 100, 204],
      ['L', 100, 200],
      ['Z'],
    ])
  })

  it('emits a plain trapezoid when the base floats above the floor', () => {
    expect(trapezoidPath({ x: 100, y: 20, width: 40, height: 100 }, 0.06, 200)).toEqual([
      ['M', 102.4, 20],
      ['L', 137.6, 20],
      ['L', 140, 120],
      ['L', 100, 120],
      ['Z'],
    ])
  })

  it('clamps the taper inset to half the width', () => {
    const path = trapezoidPath({ x: 100, y: 20, width: 40, height: 180 }, 0.9, 200)
    expect(path[0]).toEqual(['M', 120, 20])
  })

  it('is pure: stable across calls and leaves its input unmutated', () => {
    const shape = { x: 100, y: 20, width: 40, height: 180 }
    const first = trapezoidPath(shape, 0.06, 200)
    const second = trapezoidPath(shape, 0.06, 200)
    expect(first).toEqual(second)
    expect(shape).toEqual({ x: 100, y: 20, width: 40, height: 180 })
  })
})

describe('isTaperActive', () => {
  it('is false for a missing or non-positive taper', () => {
    expect(isTaperActive(undefined)).toBe(false)
    expect(isTaperActive(null)).toBe(false)
    expect(isTaperActive(0)).toBe(false)
    expect(isTaperActive(-1)).toBe(false)
  })

  it('is true for a positive taper', () => {
    expect(isTaperActive(0.06)).toBe(true)
  })
})
