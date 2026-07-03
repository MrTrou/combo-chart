import type { ChartData, ChartSeries, SeriesType, ValidatedChartData } from './types'

/** Error thrown when {@link validateChartData} receives unusable input. */
export class ChartDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ChartDataError'
  }
}

const KNOWN_TYPES: ReadonlySet<SeriesType> = new Set<SeriesType>(['area', 'areaspline', 'spline', 'line', 'bar'])

function isKnownType(type: string): type is SeriesType {
  return KNOWN_TYPES.has(type as SeriesType)
}

/** Coerce a raw value to a finite number or `null` (numeric strings parsed; `NaN`/`±Infinity`/non-numeric -> `null`, and warns). */
function coerceValue(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  console.warn(`[ComboChart] Non-numeric value ${JSON.stringify(value)} coerced to null.`)
  return null
}

/** Fit a data array to `length`: truncate if long, pad with `null` if short. */
function fitToLength(data: (number | null)[], length: number): (number | null)[] {
  if (data.length === length) return data
  if (data.length > length) return data.slice(0, length)
  const padding = Array.from<unknown, null>({ length: length - data.length }, () => null)
  return [...data, ...padding]
}

/**
 * Validate + normalize raw chart input.
 *
 * - empty `series`        -> throws {@link ChartDataError}
 * - empty `categories`    -> throws {@link ChartDataError}
 * - unknown `type`        -> throws {@link ChartDataError}
 * - data length mismatch  -> pad with `null` / truncate (and `console.warn`)
 * - `NaN` / `±Infinity`   -> coerced to `null`
 * - explicit `null`       -> preserved as a gap
 * - series count != 4     -> allowed (the chart renders any N series)
 *
 * Returns a NEW {@link ChartData}; the input is never mutated.
 */
export function validateChartData(data: ChartData): ValidatedChartData {
  if (data === null || typeof data !== 'object') {
    throw new ChartDataError('ChartData must be an object with `categories` and `series`.')
  }
  if (!Array.isArray(data.series) || data.series.length === 0) {
    throw new ChartDataError('ChartData.series must contain at least one series.')
  }
  if (!Array.isArray(data.categories) || data.categories.length === 0) {
    throw new ChartDataError('ChartData.categories must contain at least one category.')
  }

  const categories = [...data.categories]
  const length = categories.length

  const series: ChartSeries[] = data.series.map((current) => {
    if (current === null || typeof current !== 'object') {
      throw new ChartDataError('Each series must be an object with `name`, `type`, and `data`.')
    }
    if (!isKnownType(current.type)) {
      throw new ChartDataError(
        `Unknown series type "${String(current.type)}" for series "${String(current.name)}". ` +
          'Expected one of: area, areaspline, spline, line, bar.',
      )
    }
    if (!Array.isArray(current.data)) {
      throw new ChartDataError(`Series "${String(current.name)}" .data must be an array.`)
    }

    const cleaned = current.data.map(coerceValue)
    if (cleaned.length !== length) {
      console.warn(
        `[ComboChart] Series "${current.name}" has ${cleaned.length} value(s) but there ` +
          `are ${length} categories; ` +
          `${cleaned.length > length ? 'truncating' : 'padding with null'} to match.`,
      )
    }

    return { ...current, data: fitToLength(cleaned, length) }
  })

  return { categories, series } as ValidatedChartData
}
