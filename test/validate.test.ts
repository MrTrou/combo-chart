import { describe, it, expect, vi, afterEach } from 'vitest'

import type { ChartData } from '../src/types'
import { validateChartData, ChartDataError } from '../src/validate'

/** A small, valid 3-category / 2-series fixture. */
const base = (): ChartData => ({
  categories: ['10.06.2026', '11.06.2026', '12.06.2026'],
  series: [
    { name: 'A', type: 'area', data: [1, 2, 3] },
    { name: 'B', type: 'line', data: [4, 5, 6] },
  ],
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('validateChartData', () => {
  it('throws a typed error on an empty series array', () => {
    expect(() => validateChartData({ categories: ['a'], series: [] })).toThrow(ChartDataError)
  })

  it('throws a typed error on an empty categories array', () => {
    expect(() => validateChartData({ categories: [], series: [{ name: 'A', type: 'line', data: [] }] })).toThrow(
      ChartDataError,
    )
  })

  it('throws on an unknown series type (not one of the 5)', () => {
    const bad = {
      categories: ['a'],
      series: [{ name: 'x', type: 'pie', data: [1] }],
    } as unknown as ChartData
    expect(() => validateChartData(bad)).toThrow(ChartDataError)
  })

  it('accepts areaspline as a known series type (smooth Cost area)', () => {
    const data = {
      categories: ['a'],
      series: [{ name: 'Cost', type: 'areaspline', data: [1] }],
    } as unknown as ChartData
    expect(() => validateChartData(data)).not.toThrow()
  })

  it('allows a series count != 4 (renders any N)', () => {
    const out = validateChartData(base())
    expect(out.series).toHaveLength(2)
  })

  it('pads a too-short data array with null and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const data = base()
    data.series[0].data = [1] // categories length is 3
    const out = validateChartData(data)
    expect(out.series[0].data).toEqual([1, null, null])
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('truncates a too-long data array and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const data = base()
    data.series[1].data = [1, 2, 3, 4, 5] // categories length is 3
    const out = validateChartData(data)
    expect(out.series[1].data).toEqual([1, 2, 3])
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('coerces NaN / +Infinity / -Infinity to null', () => {
    const data: ChartData = {
      categories: ['a', 'b', 'c', 'd', 'e'],
      series: [
        {
          name: 'A',
          type: 'spline',
          data: [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 5, null],
        },
      ],
    }
    const out = validateChartData(data)
    expect(out.series[0].data).toEqual([null, null, null, 5, null])
  })

  it('preserves explicit null values as gaps', () => {
    const data: ChartData = {
      categories: ['a', 'b', 'c'],
      series: [{ name: 'A', type: 'area', data: [1, null, 3] }],
    }
    const out = validateChartData(data)
    expect(out.series[0].data).toEqual([1, null, 3])
  })

  it('does not mutate the input data', () => {
    const data = base()
    const snapshot = structuredClone(data)
    validateChartData(data)
    expect(data).toEqual(snapshot)
  })

  it('throws a typed ChartDataError when a series .data is not an array', () => {
    const bad = { categories: ['a'], series: [{ name: 'A', type: 'line', data: null }] } as unknown as ChartData
    expect(() => validateChartData(bad)).toThrow(ChartDataError)
  })

  it('throws a typed ChartDataError when a series entry is null / not an object', () => {
    const bad = { categories: ['a'], series: [null] } as unknown as ChartData
    expect(() => validateChartData(bad)).toThrow(ChartDataError)
  })

  it('throws a typed ChartDataError when the top-level data is null', () => {
    expect(() => validateChartData(null as unknown as ChartData)).toThrow(ChartDataError)
  })

  it('coerces numeric strings to numbers and warns on truly non-numeric', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const data = {
      categories: ['a', 'b'],
      series: [{ name: 'A', type: 'line', data: ['42', 'x'] }],
    } as unknown as ChartData
    const out = validateChartData(data)
    expect(out.series[0].data).toEqual([42, null])
    expect(warn).toHaveBeenCalled()
  })
})
