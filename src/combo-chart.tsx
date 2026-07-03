import Highcharts from 'highcharts'
import { HighchartsReact } from 'highcharts-react-official'
import { useEffect, useMemo, useRef } from 'react'

import { buildOption } from './build-option'
import { ChartErrorBoundary } from './chart-error-boundary'
import { isTaperActive, TRAPEZOID_TAPER_KEY, trapezoidPath } from './trapezoid'
import type { TrapezoidCustom } from './trapezoid'
import type { ChartData, RenderOptions } from './types'
import { validateChartData } from './validate'

/**
 * Trapezoidal columns. Highcharts columns render as plain rectangles, but the
 * reference's CPA bars are slightly trapezoidal (narrow top, wider base). We wrap
 * the column series' `translate` once and, for any series flagged with
 * `custom.trapezoidTaper`, rewrite each point's rect `shapeArgs` into a trapezoid
 * PATH — Highcharts then fills + strokes (white border) it like a normal column.
 */
interface TrapPoint {
  shapeArgs?: { x?: number; y?: number; width?: number; height?: number; d?: unknown }
  shapeType?: string
}
interface TrapSeries {
  points: TrapPoint[]
  options: { custom?: TrapezoidCustom }
  yAxis: { len: number }
}
/**
 * BLAST RADIUS — global Highcharts monkey-patch (module-scope, runs at import time).
 *
 * This block mutates the SHARED, app-global `Highcharts.seriesTypes.column.prototype`,
 * so it affects EVERY column series in the entire app, not just this chart.
 *
 * The `__trapezoidWrapped` sentinel prevents double-wrapping and survives HMR
 * re-imports because the prototype object is global (it persists across module
 * re-evaluations in the same JS runtime).
 *
 * The wrapped `translate` is a no-op for any column series that lacks
 * `custom.trapezoidTaper`, so non-trapezoid column charts are unaffected.
 *
 * It is intentionally kept at module scope (NOT moved into the component or a
 * useEffect): relocating it would allow column charts that render before — or
 * outside — this component's first paint to draw un-tapered bars.
 *
 * Caveat: it is unsafe to assume square bars for a second column series on the
 * same page; any column series rendered after this module is imported will go
 * through the wrapper (harmlessly, unless it sets `custom.trapezoidTaper`).
 */
const columnProto = (Highcharts as unknown as { seriesTypes: { column: { prototype: Record<string, unknown> } } })
  .seriesTypes.column.prototype
if (columnProto.__trapezoidWrapped !== true) {
  columnProto.__trapezoidWrapped = true
  Highcharts.wrap(columnProto, 'translate', function (this: TrapSeries, proceed: () => void) {
    proceed.call(this)
    const taper = this.options.custom?.[TRAPEZOID_TAPER_KEY]
    if (!isTaperActive(taper)) return
    const floor = this.yAxis.len
    for (const point of this.points) {
      const sa = point.shapeArgs
      if (sa?.x == null || sa.y == null || sa.width == null || sa.height == null) continue
      // Base on the plot floor => skirt dropped a few px below the (clipped) floor so blue reaches the
      // baseline with no white bottom edge; a floating base => plain trapezoid. Geometry: trapezoidPath.
      point.shapeType = 'path'
      sa.d = trapezoidPath({ x: sa.x, y: sa.y, width: sa.width, height: sa.height }, taper, floor)
    }
  })
}

/** This chart's OUTSIDE tooltip container (Highcharts appends one per chart to <body>); scoped so multiple <ComboChart> instances never fight over a global selector. */
function outsideTooltipContainer(chart: Highcharts.Chart | undefined): HTMLElement | undefined {
  return (chart?.tooltip as unknown as { container?: HTMLElement } | undefined)?.container
}

export interface ComboChartProps {
  /** Data-driven input: shared categories + any N parallel series. */
  data: ChartData
  options?: RenderOptions
}

/**
 * Data-driven combo chart.
 *
 * This is the ONLY module that imports Highcharts at runtime (rendering
 * isolation) — `types.ts`, `validate.ts` and `buildOption.ts` stay library
 * agnostic. Pass any N series via {@link ChartData}; feed it `referenceData` to
 * get the four reference series (area · column · spline · line).
 */
function ComboChartInner({ data, options }: ComboChartProps) {
  const chartRef = useRef<HighchartsReact.RefObject>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const hcOptions = useMemo<Highcharts.Options>(() => buildOption(validateChartData(data), options), [data, options])

  // Reflow on container resize (HighchartsReact already reflows on window
  // resize; this also covers layout-driven width changes of the wrapper).
  useEffect(() => {
    const wrapper = wrapperRef.current
    if (wrapper === null) return
    const observer = new ResizeObserver(() => {
      chartRef.current?.chart.reflow()
    })
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [])

  // First-show gate: suppress the glide transition for the OUTSIDE tooltip container's
  // INITIAL positioning so it doesn't slide in from the page corner (0,0). After the first
  // placement we remove .no-anim, so every later move glides (CSS transition lives in index.css).
  useEffect(() => {
    let done = false
    const observer = new MutationObserver(() => {
      const el = outsideTooltipContainer(chartRef.current?.chart)
      if (el) arm(el)
    })
    function arm(el: Element) {
      if (done) return
      done = true
      el.classList.add('no-anim')
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('no-anim')))
      observer.disconnect()
    }
    const existing = outsideTooltipContainer(chartRef.current?.chart)
    if (existing) arm(existing)
    else observer.observe(document.body, { childList: true })
    return () => observer.disconnect()
  }, [])

  // On cursor-leave: add '.leaving' (CSS fades opacity to 0) and move the card to the plot center, so it
  // glides to center while fading out (the reference leave effect). Visibility is restored by the
  // positioner, which removes '.leaving' on the next show/move (buildOption.ts) -- robust to re-entry.
  useEffect(() => {
    const wrap = wrapperRef.current
    if (wrap === null) return
    const onLeave = () => {
      const chart = chartRef.current?.chart
      const cont = outsideTooltipContainer(chart)
      if (chart === undefined || cont === undefined) return
      const box = chart.container.getBoundingClientRect()
      const cx = box.left + chart.plotLeft + chart.plotWidth / 2
      const cy = box.top + chart.plotTop + chart.plotHeight / 2
      cont.style.left = `${cx - cont.offsetWidth / 2 + window.scrollX}px`
      cont.style.top = `${cy - cont.offsetHeight / 2 + window.scrollY}px`
      cont.classList.add('leaving')
    }
    wrap.addEventListener('mouseleave', onLeave)
    return () => {
      wrap.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return (
    <div ref={wrapperRef} style={{ width: '100%', height: 424 }}>
      <HighchartsReact
        ref={chartRef}
        highcharts={Highcharts}
        options={hcOptions}
        containerProps={{ style: { width: '100%', height: '100%' } }}
      />
    </div>
  )
}

export function ComboChart({ data, options }: ComboChartProps) {
  return (
    <ChartErrorBoundary>
      <ComboChartInner data={data} options={options} />
    </ChartErrorBoundary>
  )
}

export default ComboChart
