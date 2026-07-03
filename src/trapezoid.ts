/** Highcharts `custom` key carrying the column taper ratio; consumed by the column
 *  `translate` wrap in combo-chart.tsx. Shared so emit + read never drift. */
export const TRAPEZOID_TAPER_KEY = 'trapezoidTaper' as const

/** Shape of the `custom` bag a tapered column series carries. */
export type TrapezoidCustom = Readonly<Partial<Record<typeof TRAPEZOID_TAPER_KEY, number>>>

export type SvgPathCommand = [string, ...number[]]
export interface TrapezoidShape {
  x: number
  y: number
  width: number
  height: number
}

/** True Highcharts-`custom` guard: taper present and positive (no-op-for-untagged otherwise). */
export const isTaperActive = (taper: number | null | undefined): taper is number => taper != null && taper > 0

/** Pure column→trapezoid SVG path. base-on-floor => skirt (base+4, clipped); floating => plain trapezoid.
 *  Mirrors combo-chart.tsx wrap exactly; no Highcharts/DOM dependency. */
export function trapezoidPath(shape: TrapezoidShape, taper: number, floor: number): SvgPathCommand[] {
  const dx = Math.min(shape.width * taper, shape.width / 2)
  const base = shape.y + shape.height
  return base >= floor - 0.5
    ? [
        ['M', shape.x + dx, shape.y],
        ['L', shape.x + shape.width - dx, shape.y],
        ['L', shape.x + shape.width, base],
        ['L', shape.x + shape.width, base + 4],
        ['L', shape.x, base + 4],
        ['L', shape.x, base],
        ['Z'],
      ]
    : [
        ['M', shape.x + dx, shape.y],
        ['L', shape.x + shape.width - dx, shape.y],
        ['L', shape.x + shape.width, base],
        ['L', shape.x, base],
        ['Z'],
      ]
}
