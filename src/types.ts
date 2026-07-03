/**
 * Library-agnostic chart data contract.
 *
 * IMPORTANT: this module intentionally has NO dependency on Highcharts (or any
 * charting library). It is the single public input shape consumed by
 * `<ComboChart>` and the pure `buildOption()` mapper.
 *
 * Rendering policy: the chart renders ANY N series, derived entirely from
 * {@link ChartData}. The four reference series (Cost / CPA / ROI / Conversions)
 * shipped in `referenceData.ts` are just one example dataset — nothing in the
 * rendering path hard-codes them.
 */

/** Supported logical series types (mapped to Highcharts types in `buildOption`). */
export type SeriesType = 'area' | 'areaspline' | 'spline' | 'line' | 'bar'

/** Marker symbol drawn at each point and in the hover state. */
export type SeriesSymbol = 'circle' | 'square' | 'diamond' | 'triangle'

/** Axis / tooltip unit. `''` means unit-less. */
export type SeriesUnit = '%' | '$' | ''

/** A single data sequence, aligned positionally with {@link ChartData.categories}. */
export interface ChartSeries {
  /** Display name (used in the tooltip and legend). */
  name: string
  type: SeriesType
  /** Values aligned positionally with categories; `null` renders as a gap. */
  data: (number | null)[]
  /** Optional series color (hex / rgb). Falls back to the Highcharts palette. */
  color?: string
  /** Index into the y-axis list for multi-axis charts. Default `0`. */
  yAxis?: number
  /** Explicit max for this series' own y-axis; keeps small-value series (e.g. bars) from filling the axis. */
  yAxisMax?: number
  /** Axis / tooltip unit. Default `''`. */
  unit?: SeriesUnit
  /** Marker symbol. Default `'circle'`. */
  symbol?: SeriesSymbol
  /** Stroke width in px for line/spline series (the reference's green spline is bolder). Default 3. */
  lineWidth?: number
  /** Hover-marker fill, distinct from `color`: the reference ROI marker is a brighter green than its line. Defaults to `color`. */
  markerColor?: string
  /** Optional y-value zones: recolor the line where values cross a threshold (the reference ROI spline brightens to a lighter green at its day-4 trough). */
  zones?: { value?: number; color: string }[]
}

/** The full chart input: shared categories + N parallel series. */
export interface ChartData {
  /** X-axis categories, e.g. `'DD.MM.YYYY'` date strings. */
  categories: string[]
  /** One or more parallel data sequences (renders any N). */
  series: ChartSeries[]
}

/** {@link ChartData} proven valid by `validateChartData`; branded so `buildOption` only accepts validated input. */
export type ValidatedChartData = ChartData & { readonly __validated: true }

/** Presentation-level overrides applied on top of the data-driven defaults. */
export interface RenderOptions {
  /** Optional chart title. */
  title?: string
  /** Plot-area background (the pink-tinted band). Default `'#FCEBEB'`. */
  plotBackgroundColor?: string
  /** Load + hover animation duration in ms. Default `1000`. */
  animationDuration?: number
  /**
   * Fraction of each axis range reserved BELOW zero, so every series' zero
   * baseline sits above the plot floor with a shared bottom margin (each axis
   * min becomes `-yAxisMax * factor`). Default `0` (zero at the plot floor).
   */
  axisMinFactor?: number
}
