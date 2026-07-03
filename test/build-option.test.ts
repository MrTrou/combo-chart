import type { Point } from 'highcharts'
import { describe, it, expect } from 'vitest'

import { buildOption as buildRaw } from '../src/build-option'
import { referenceData } from '../src/reference-data'
import { TRAPEZOID_TAPER_KEY } from '../src/trapezoid'
import type { TrapezoidCustom } from '../src/trapezoid'
import type { ChartData, RenderOptions } from '../src/types'
import { validateChartData } from '../src/validate'

const buildOption = (data: ChartData, options?: RenderOptions) => buildRaw(validateChartData(data), options)

/**
 * Structural probe for reading series options in tests. Highcharts v13 types
 * `Options.series` as `(SeriesOptionsType | UnknownSeriesOptions)[]`, so we read
 * the fields we care about through this narrow view (no `any`).
 */
interface SeriesProbe {
  type?: string
  color?: string
  marker?: { symbol?: string; radius?: number; states?: { hover?: { fillColor?: string } } }
  fillOpacity?: number
  borderWidth?: number
  borderColor?: string
  pointWidth?: number
  maxPointWidth?: number
  borderRadius?: number
  custom?: TrapezoidCustom
  zones?: { value?: number; color: string }[]
}
const probe = (series: unknown): SeriesProbe => series as SeriesProbe

/** One series of each type, on four distinct axes. */
const sample: ChartData = {
  categories: ['d1', 'd2', 'd3'],
  series: [
    { name: 'Area', type: 'area', data: [1, 2, 3], color: '#F1C40F', unit: '$', yAxis: 0 },
    { name: 'Bar', type: 'bar', data: [3, 2, 1], color: '#5B9BD5', unit: '$', yAxis: 1, symbol: 'square' },
    {
      name: 'Spline',
      type: 'spline',
      data: [2, 3, 4],
      color: '#249C3B',
      unit: '%',
      yAxis: 2,
      markerColor: '#35BF00',
      zones: [{ value: 75, color: '#35BF00' }, { color: '#249C3B' }],
    },
    { name: 'Line', type: 'line', data: [4, 5, 6], color: '#B5179E', unit: '', yAxis: 3, symbol: 'square' },
  ],
}

describe('buildOption — type mapping', () => {
  it('maps area->area, spline->spline, line->line, bar->column', () => {
    const option = buildOption(sample)
    const types = (option.series ?? []).map((series) => probe(series).type)
    expect(types).toEqual(['area', 'column', 'spline', 'line'])
  })

  it('renders the reference Cost as a smooth areaspline (a bit smoother than straight area)', () => {
    const cost = probe((buildOption(referenceData).series ?? [])[0])
    expect(cost.type).toBe('areaspline')
    expect(cost.fillOpacity).toBe(0.6)
  })

  it('CPA series matches the reference SoT dataset', () => {
    const cpa = referenceData.series.find((s) => s.name === 'CPA')
    expect(cpa?.data).toEqual([0.68, 0.86, 1.23, 0.79, 0.71])
  })
})

describe('buildOption — per-series styling', () => {
  it('applies each series color', () => {
    const option = buildOption(sample)
    const colors = (option.series ?? []).map((series) => probe(series).color)
    expect(colors).toEqual(['#F1C40F', '#5B9BD5', '#249C3B', '#B5179E'])
  })

  it('maps the marker symbol per series', () => {
    const option = buildOption(sample)
    const bar = probe((option.series ?? [])[1])
    const line = probe((option.series ?? [])[3])
    expect(bar.marker?.symbol).toBe('square')
    expect(line.marker?.symbol).toBe('square')
  })

  it('sets symbol-series marker radius to 5.5 (11px square = reference, down from 12px)', () => {
    const option = buildOption(sample)
    const bar = probe((option.series ?? [])[1])
    const line = probe((option.series ?? [])[3])
    expect(bar.marker?.radius).toBe(5.5)
    expect(line.marker?.radius).toBe(5.5)
  })

  it('uses markerColor as the hover-marker fill for symbol-less series only', () => {
    const option = buildOption(sample)
    const spline = probe((option.series ?? [])[2])
    const area = probe((option.series ?? [])[0])
    expect(spline.marker?.states?.hover?.fillColor).toBe('#35BF00')
    expect(area.marker?.states?.hover?.fillColor).toBeUndefined()
  })

  it('sets area fillOpacity to 0.6', () => {
    const option = buildOption(sample)
    const area = probe((option.series ?? [])[0])
    expect(area.type).toBe('area')
    expect(area.fillOpacity).toBe(0.6)
  })

  it('gives column (bar) series a white border, a capped max width, and a trapezoid taper', () => {
    const option = buildOption(sample)
    const bar = probe((option.series ?? [])[1])
    expect(bar.type).toBe('column')
    expect(bar.borderColor).toBe('#ffffff')
    expect(bar.borderWidth).toBe(2)
    expect(bar.maxPointWidth).toBe(40)
    expect(bar.pointWidth).toBeUndefined()
    expect(bar.borderRadius).toBe(1)
    expect(bar.custom?.[TRAPEZOID_TAPER_KEY]).toBe(0.06)
  })

  it('threads y-zones through only for series that declare them', () => {
    const option = buildOption(sample)
    const spline = probe((option.series ?? [])[2])
    const line = probe((option.series ?? [])[3])
    expect(spline.zones).toEqual([{ value: 75, color: '#35BF00' }, { color: '#249C3B' }])
    expect(line.zones).toBeUndefined()
  })

  it('defaults the global series lineWidth to 2 (thin reference strokes)', () => {
    const option = buildOption(sample)
    const seriesOpts = option.plotOptions?.series
    expect(seriesOpts?.lineWidth).toBe(2)
  })
})

describe('buildOption — axes', () => {
  it('uses a category x-axis with no crosshair (reference shows none on hover)', () => {
    const option = buildOption(sample)
    const xAxis = option.xAxis
    expect(Array.isArray(xAxis)).toBe(false)
    if (Array.isArray(xAxis) || !xAxis) throw new Error('expected a single xAxis object')
    expect(xAxis.type).toBe('category')
    expect(xAxis.categories).toEqual(['d1', 'd2', 'd3'])
    expect(xAxis.crosshair).toBe(false)
  })

  it('builds a yAxis ARRAY (one per distinct index), all min:0 and left-stacked', () => {
    const option = buildOption(sample)
    const yAxis = option.yAxis
    expect(Array.isArray(yAxis)).toBe(true)
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    expect(yAxis).toHaveLength(4)
    for (const axis of yAxis) {
      expect(axis.min).toBe(0)
      expect(axis.opposite).toBe(false)
    }
  })

  it('axisMinFactor reserves a shared bottom margin below zero (min = -yAxisMax * factor)', () => {
    const data: ChartData = {
      categories: ['d1', 'd2'],
      series: [
        { name: 'Cost', type: 'area', data: [10, 20], yAxis: 0, yAxisMax: 80 },
        { name: 'Conv', type: 'line', data: [3, 5], yAxis: 1, yAxisMax: 120 },
      ],
    }
    const yAxis = buildOption(data, { axisMinFactor: 0.35 }).yAxis
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    expect(yAxis[0]?.min).toBeCloseTo(-28)
    expect(yAxis[1]?.min).toBeCloseTo(-42)
  })

  it('does not clip negatives: an axis with negative data auto-scales below zero (min not forced to 0)', () => {
    const data: ChartData = {
      categories: ['d1', 'd2'],
      series: [{ name: 'Delta', type: 'line', data: [-5, 10], yAxis: 0, yAxisMax: 20 }],
    }
    const yAxis = buildOption(data).yAxis
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    expect(yAxis[0]?.min).toBeUndefined()
  })

  it('keeps min:0 for all-positive axes (reference baseline alignment preserved)', () => {
    const data: ChartData = {
      categories: ['d1', 'd2'],
      series: [{ name: 'Pos', type: 'line', data: [5, 10], yAxis: 0, yAxisMax: 20 }],
    }
    const yAxis = buildOption(data).yAxis
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    expect(yAxis[0]?.min).toBe(0)
  })

  it('hasNegative wins over axisMinFactor>0 so negatives are never clipped', () => {
    const data: ChartData = {
      categories: ['d1', 'd2'],
      series: [{ name: 'Delta', type: 'line', data: [-5, 10], yAxis: 0, yAxisMax: 20 }],
    }
    const yAxis = buildOption(data, { axisMinFactor: 0.35 }).yAxis
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    expect(yAxis[0]?.min).toBeUndefined()
  })

  it('disables Highcharts y-axis labels (baselines are drawn in the sidebar, not by the chart)', () => {
    const option = buildOption(sample)
    const yAxis = option.yAxis
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    for (const axis of yAxis) {
      expect(axis.labels?.enabled).toBe(false)
    }
  })

  it('collapses series sharing one axis into a single yAxis entry', () => {
    const shared: ChartData = {
      categories: ['d1', 'd2'],
      series: [
        { name: 'A', type: 'line', data: [1, 2], yAxis: 0 },
        { name: 'B', type: 'line', data: [3, 4], yAxis: 0 },
      ],
    }
    const option = buildOption(shared)
    const yAxis = option.yAxis
    if (!Array.isArray(yAxis)) throw new Error('expected a yAxis array')
    expect(yAxis).toHaveLength(1)
  })
})

describe('buildOption — tooltip', () => {
  it('is shared, useHTML and rounded', () => {
    const option = buildOption(sample)
    expect(option.tooltip?.shared).toBe(true)
    expect(option.tooltip?.useHTML).toBe(true)
    expect(option.tooltip?.borderRadius).toBe(6)
  })

  it('formatter renders a date header + colored rows with bold values', () => {
    const option = buildOption(referenceData)
    const formatter = option.tooltip?.formatter
    expect(typeof formatter).toBe('function')
    if (typeof formatter !== 'function') throw new Error('expected a formatter function')

    // Mimic Highcharts' shared-tooltip `this` (typed as Point in v13).
    const context = {
      x: 2,
      points: [
        { series: { name: 'Cost', color: '#F1C40F' }, y: 44.36 },
        { series: { name: 'ROI confirmed', color: '#249C3B' }, y: 161.47 },
      ],
    } as unknown as Point

    const call = formatter as unknown as (this: Point) => string
    const html = call.call(context)

    expect(html).toContain('12.06.2026') // categories[2]
    expect(html).toContain('Cost')
    expect(html).toContain('44.36')
    expect(html).toContain('161.47')
    expect(html).not.toContain('$')
    expect(html).not.toContain('%')
    expect(html).toContain('<b>')
  })

  it('resolves tooltip bullet color per series by INDEX (duplicate names do not collide)', () => {
    const data: ChartData = {
      categories: ['d1'],
      series: [
        { name: 'X', type: 'line', data: [1], color: '#111111', yAxis: 0 },
        { name: 'X', type: 'line', data: [2], color: '#222222', yAxis: 0 },
      ],
    }
    const formatter = buildOption(data).tooltip?.formatter
    if (typeof formatter !== 'function') throw new Error('expected a formatter function')
    const context = {
      x: 0,
      points: [
        { series: { name: 'X', color: '#999999', index: 0 }, y: 1 },
        { series: { name: 'X', color: '#999999', index: 1 }, y: 2 },
      ],
    } as unknown as Point
    const html = (formatter as unknown as (this: Point) => string).call(context)
    expect(html).toContain('#111111')
    expect(html).toContain('#222222')
  })
})

describe('buildOption — chrome', () => {
  it('disables the legend (reference shows none)', () => {
    expect(buildOption(sample).legend?.enabled).toBe(false)
  })
})

describe('buildOption — chart + purity', () => {
  it('defaults plotBackgroundColor + backgroundColor (#FCEBEB) and animation duration (1000)', () => {
    const option = buildOption(sample)
    expect(option.chart?.plotBackgroundColor).toBe('#FCEBEB')
    expect(option.chart?.backgroundColor).toBe('#FCEBEB')
    const animation = option.chart?.animation
    if (typeof animation !== 'object' || animation === null) {
      throw new Error('expected an animation object')
    }
    expect(animation.duration).toBe(1000)
  })

  it('honors plotBackgroundColor + animationDuration overrides', () => {
    const option = buildOption(sample, { plotBackgroundColor: '#ffffff', animationDuration: 250 })
    expect(option.chart?.plotBackgroundColor).toBe('#ffffff')
    const animation = option.chart?.animation
    if (typeof animation !== 'object' || animation === null) {
      throw new Error('expected an animation object')
    }
    expect(animation.duration).toBe(250)
  })

  it('is pure on the reference data (no throw, 4 series out)', () => {
    expect(() => buildOption(referenceData)).not.toThrow()
    expect(buildOption(referenceData).series).toHaveLength(4)
  })
})

describe('buildOption — tooltip (responsive, reference-matched)', () => {
  const ttData: ChartData = {
    categories: ['10.06.2026', '11.06.2026', '12.06.2026'],
    series: [
      { name: 'Cost', type: 'areaspline', color: '#FFF39C', unit: '$', yAxis: 0, yAxisMax: 77, data: [2, 25, 44.36] },
      { name: 'CPA', type: 'bar', color: '#356FFD', unit: '$', yAxis: 1, yAxisMax: 80, data: [1, 1, 1.23] },
    ],
  }
  function renderTip(chartWidth: number): string {
    const fmt = buildOption(ttData).tooltip?.formatter
    if (typeof fmt !== 'function') throw new Error('expected a tooltip formatter')
    const ctx = {
      x: 2,
      points: [
        { series: { name: 'Cost', color: '#FFF39C', chart: { chartWidth } }, y: 44.36 },
        { series: { name: 'CPA', color: '#356FFD', chart: { chartWidth } }, y: 1.23 },
      ],
    }
    return (fmt as unknown as (this: unknown) => string).call(ctx)
  }
  it('anchors to the reference at 800px (date 20px, rows 25.5px, 20px dots)', () => {
    const html = renderTip(800)
    expect(html).toContain('font-size:20px') // date header (smaller than rows, per reference)
    expect(html).toContain('font-size:25.5px') // row text
    expect(html).toMatch(/width:20px;height:20px/) // dot diameter
  })
  it('renders a FIXED-size tooltip regardless of chart width (no resize jitter, like the reference)', () => {
    const html = renderTip(400)
    expect(html).toContain('font-size:20px') // date — same as at 800px (fixed, not scaled)
    expect(html).toContain('font-size:25.5px') // rows — same as at 800px
    expect(html).toMatch(/width:20px;height:20px/) // dots — same as at 800px
  })
})

describe('buildOption — tooltip positioning + shadow + corners', () => {
  it('tooltip is data-anchored like Chart.js position:average — not cursor-following', () => {
    const tt = buildOption(referenceData).tooltip
    expect(tt?.followPointer).toBe(false)
  })

  it('positioner: clamps the card into the plot and un-hides THIS leaving tooltip (scoped container)', () => {
    const container = document.createElement('div')
    container.className = 'highcharts-tooltip-container leaving'
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const fakeThis = {
      chart: { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 700 },
      container,
    } as unknown as import('highcharts').Tooltip
    const pos = positioner.call(fakeThis, 120, 48, {
      plotX: 100,
      plotY: 80,
    } as unknown as import('highcharts').TooltipPositionerPointObject)
    expect(Number.isFinite(pos.x)).toBe(true)
    expect(Number.isFinite(pos.y)).toBe(true)
    expect(container.classList.contains('leaving')).toBe(false)
  })
  it('positioner: shared hover points anchor the card at their average y — cursor y is ignored', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const chartBase = { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 700 }
    const at = (chart: object, plotY: number) =>
      positioner.call({ chart } as unknown as import('highcharts').Tooltip, 120, 48, {
        plotX: 100,
        plotY,
      } as unknown as import('highcharts').TooltipPositionerPointObject)
    const hoverPoints = [{ plotY: 60 }, { plotY: 120 }] // average = 90
    const cursorHigh = at({ ...chartBase, hoverPoints }, 5)
    const cursorLow = at({ ...chartBase, hoverPoints }, 275)
    expect(cursorHigh).toEqual(cursorLow) // parked: anchor is a function of the points, not the cursor
    expect(cursorHigh).toEqual(at(chartBase, 90)) // equals the average-anchored position
  })

  it('positioner: null-plotY hover points are ignored in the y-average (not counted as 0)', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const chartBase = { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 700 }
    const at = (chart: object) =>
      positioner.call({ chart } as unknown as import('highcharts').Tooltip, 120, 48, {
        plotX: 100,
        plotY: 5,
      } as unknown as import('highcharts').TooltipPositionerPointObject)
    const withNull = at({ ...chartBase, hoverPoints: [{ plotY: 60 }, { plotY: null }, { plotY: 120 }] })
    const withoutNull = at({ ...chartBase, hoverPoints: [{ plotY: 60 }, { plotY: 120 }] })
    expect(withNull).toEqual(withoutNull) // null ignored -> avg(60,120)=90, not (60+0+120)/3=60
  })

  it('positioner: NaN-plotY hover points are ignored in the y-average', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const chartBase = { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 700 }
    const at = (chart: object) =>
      positioner.call({ chart } as unknown as import('highcharts').Tooltip, 120, 48, {
        plotX: 100,
        plotY: 5,
      } as unknown as import('highcharts').TooltipPositionerPointObject)
    const withNaN = at({ ...chartBase, hoverPoints: [{ plotY: 60 }, { plotY: Number.NaN }, { plotY: 120 }] })
    const withoutNaN = at({ ...chartBase, hoverPoints: [{ plotY: 60 }, { plotY: 120 }] })
    expect(withNaN).toEqual(withoutNaN)
  })

  it('positioner: places the card BESIDE the anchor - right side when it fits (left-half category)', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const fakeThis = {
      chart: { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 700 },
    } as unknown as import('highcharts').Tooltip
    // anchor at chart x = 50 + 100 = 150; right side fits: 150 + 31 + 120 <= 650
    const pos = positioner.call(fakeThis, 120, 48, {
      plotX: 100,
      plotY: 150,
    } as unknown as import('highcharts').TooltipPositionerPointObject)
    expect(pos.x).toBe(150 + 31 - 16) // card left edge = anchor + gap(31), minus the outside-container INSET(16)
  })

  it('positioner: flips to the LEFT side of the anchor when the right side does not fit', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const fakeThis = {
      chart: { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 700 },
    } as unknown as import('highcharts').Tooltip
    // anchor 50+500=550; right: full gap needs 550+31+120=701 > 650 and even edge-flush (530) leaves
    // the anchor covered -> left: 550-31-120=399 >= 50 (fits with the full gap)
    const pos = positioner.call(fakeThis, 120, 48, {
      plotX: 500,
      plotY: 150,
    } as unknown as import('highcharts').TooltipPositionerPointObject)
    expect(pos.x).toBe(550 - 31 - 120 - 16)
  })

  it('positioner: centers on the anchor when NEITHER side fits (middle category, reference 12.06)', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const fakeThis = {
      chart: { plotLeft: 50, plotTop: 20, plotWidth: 300, plotHeight: 300, chartWidth: 420 },
    } as unknown as import('highcharts').Tooltip
    // plot 50..350; anchor 50+150=200; no side can clear the anchor with a 250px card -> center on anchor
    const pos = positioner.call(fakeThis, 250, 48, {
      plotX: 150,
      plotY: 150,
    } as unknown as import('highcharts').TooltipPositionerPointObject)
    expect(pos.x).toBe(200 - 125 - 16) // centered, within clamp [50, 100]
  })

  it('positioner: slides back to the CHART edge (overhanging the plot margin) before giving up', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    const fakeThis = {
      chart: { plotLeft: 50, plotTop: 20, plotWidth: 600, plotHeight: 300, chartWidth: 660 },
    } as unknown as import('highcharts').Tooltip
    // anchor 50+250=300; full right gap needs 331+337 > chart bound 660-8-337=315, but flush at 315
    // still clears the anchor by 15px (>= MIN_CLEAR 12) -> slide right into the margin, do NOT center
    const pos = positioner.call(fakeThis, 337, 48, {
      plotX: 250,
      plotY: 150,
    } as unknown as import('highcharts').TooltipPositionerPointObject)
    expect(pos.x).toBe(660 - 8 - 337 - 16)
  })

  it('positioner: middle category uses the empty right chart margin for the full gap (12.06 case)', () => {
    const positioner = buildOption(referenceData).tooltip?.positioner
    if (typeof positioner !== 'function') throw new Error('positioner missing')
    // real 800px demo geometry: plot 111..701, chart 800; card 336 cannot keep the gap INSIDE the
    // plot on either side of the middle anchor (406), but the empty right margin gives it room
    const fakeThis = {
      chart: { plotLeft: 111, plotTop: 95, plotWidth: 590, plotHeight: 295, chartWidth: 800 },
    } as unknown as import('highcharts').Tooltip
    const pos = positioner.call(fakeThis, 336, 174, {
      plotX: 295,
      plotY: 150,
    } as unknown as import('highcharts').TooltipPositionerPointObject)
    expect(pos.x).toBe(406 + 31 - 16) // full gap beside-right, card overhangs into the margin
  })

  it('uses a squarer corner (6px) and a darker shadow (reference match)', () => {
    const tt = buildOption(referenceData).tooltip
    expect(tt?.borderRadius).toBe(6)
    const shadow = tt?.shadow as { color?: string }
    expect(shadow.color).toBe('rgba(0,0,0,0.35)')
  })
})
