import type { ColorType, Options, Point, SeriesOptionsType, YAxisOptions } from 'highcharts'

import { TRAPEZOID_TAPER_KEY } from './trapezoid'
import type { ChartSeries, RenderOptions, SeriesSymbol, ValidatedChartData } from './types'

const HC_SYMBOL: Record<SeriesSymbol, string> = {
  circle: 'circle',
  square: 'square',
  diamond: 'diamond',
  triangle: 'triangle',
}

function colorToString(color: ColorType | undefined): string {
  return typeof color === 'string' ? color : '#666666'
}

/** Render a value as a bare number rounded to <=2 decimals (`null`/`undefined` -> en-dash). */
function formatValue(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–'
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

const HTML_ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (char) => HTML_ESCAPE[char] ?? char)
}

/**
 * Map one library-agnostic {@link ChartSeries} to a typed Highcharts series.
 * Type mapping: area->area, spline->spline, line->line, bar->`column`
 * (Highcharts "column" = vertical bars). `yAxisPosition` is the dense index
 * into the y-axis array built by {@link buildOption}.
 */
function toSeries(series: ChartSeries, yAxisPosition: number): SeriesOptionsType {
  // Only attach a `marker` when a symbol is requested. Spreading `marker: undefined`
  // would override the plotOptions.series.marker default during Highcharts' merge,
  // leaving line/spline/area series with no marker object and crashing getSymbol().
  const common = {
    name: series.name,
    data: series.data,
    color: series.color,
    yAxis: yAxisPosition,
    ...(series.symbol
      ? { marker: { enabled: true, symbol: HC_SYMBOL[series.symbol], radius: 5.5 } }
      : series.markerColor != null
        ? { marker: { states: { hover: { fillColor: series.markerColor } } } }
        : {}),
    ...(series.lineWidth != null ? { lineWidth: series.lineWidth } : {}),
    ...(series.zones != null ? { zones: series.zones } : {}),
  }

  switch (series.type) {
    case 'area':
      return { type: 'area', fillOpacity: 0.6, zIndex: 1, ...common }
    case 'areaspline':
      return { type: 'areaspline', fillOpacity: 0.6, zIndex: 1, ...common }
    case 'spline':
      return { type: 'spline', zIndex: 3, ...common }
    case 'line':
      return { type: 'line', zIndex: 3, ...common }
    case 'bar':
      // White-outlined narrow column (reference look). `custom.trapezoidTaper` is consumed by the column
      // `translate` wrap in ComboChart.tsx, which reshapes each rect into a tapered trapezoid AND drops its
      // base below the plot floor so the bottom border stroke is clipped — blue then reaches the baseline
      // with white on the top + sides only, matching the reference (no white bottom edge).
      // 0.06 = taper ratio consumed by the column `translate` wrap in ComboChart.tsx to taper bars into trapezoids.
      return {
        type: 'column',
        borderRadius: 1,
        borderColor: '#ffffff',
        borderWidth: 2,
        maxPointWidth: 40,
        custom: { [TRAPEZOID_TAPER_KEY]: 0.06 },
        zIndex: 2,
        states: { hover: { halo: { size: 0 } } },
        ...common,
      }
    default: {
      const _exhaustive: never = series.type
      throw new Error(`Unhandled series type: ${String(_exhaustive)}`)
    }
  }
}

/**
 * Minimal structural view of the tooltip formatter's `this`.
 *
 * Highcharts v13 types the formatter as `(this: Point) => ...`, but for a
 * `shared` tooltip the runtime context additionally carries `points` (one entry
 * per series at the hovered x). We read it through this view (no `any`) and fall
 * back to the single point if `points` is absent.
 */
interface TooltipPointView {
  series: { name: string; color?: ColorType; index?: number }
  y?: number | null
}
interface SharedTooltipThis {
  x?: number | string
  y?: number | null
  series?: { name: string; color?: ColorType; index?: number }
  points?: TooltipPointView[]
}

/**
 * Build a complete `Options` object from a {@link ChartData}. The builder is pure
 * at call-time and 100% data-driven (renders any N series; nothing here hard-codes
 * the reference dataset). ACKNOWLEDGED DEBT: the emitted `tooltip.positioner`
 * closure touches the DOM at render-time (clears the `.leaving` class), so the
 * OUTPUT is not DOM-free even though the builder is — relocating that un-hide into
 * ComboChart would restore a pure boundary; its behavior is now locked by a test.
 */
export function buildOption(data: ValidatedChartData, options?: RenderOptions): Options {
  const animationDuration = options?.animationDuration ?? 1000
  const plotBackgroundColor = options?.plotBackgroundColor ?? '#FCEBEB'
  const axisMinFactor = options?.axisMinFactor ?? 0

  // Distinct y-axis indices remapped to dense positions: keeps the array length
  // equal to the number of distinct axes while staying valid for sparse indices.
  const requested = data.series.map((series) => series.yAxis ?? 0)
  const distinctIndices = [...new Set(requested)].sort((a, b) => a - b)
  const positionByIndex = new Map<number, number>(
    distinctIndices.map((index, position): [number, number] => [index, position]),
  )

  const series: SeriesOptionsType[] = data.series.map((current) =>
    toSeries(current, positionByIndex.get(current.yAxis ?? 0) ?? 0),
  )

  const yAxis: YAxisOptions[] = distinctIndices.map((index, axisPos) => {
    const owner = data.series.find((current) => (current.yAxis ?? 0) === index)
    // min:0 aligns every series' baseline at the plot floor (the reference look); but forcing 0 would
    // CLIP negative data, so when this axis carries any negative value we let Highcharts auto-scale below 0.
    const hasNegative = data.series
      .filter((current) => (current.yAxis ?? 0) === index)
      .some((current) => current.data.some((value) => typeof value === 'number' && value < 0))
    return {
      min: hasNegative ? undefined : axisMinFactor > 0 ? -(owner?.yAxisMax ?? 0) * axisMinFactor : 0,
      max: owner?.yAxisMax,
      endOnTick: false, // render the exact yAxisMax (no tick rounding), so series heights match the reference 1:1
      opposite: false, // all axes stacked on the LEFT
      offset: axisPos * 16, // pack the 4 axis-label columns into a narrow gutter (reference is ~60px, not Highcharts default ~110px)
      title: { text: undefined }, // v13: text:undefined disables the axis title
      gridLineWidth: 0,
      lineWidth: 0,
      tickWidth: 0,
      labels: { enabled: false },
    }
  })

  // Tooltip closure data: series color keyed by series INDEX (dup-name safe), plus
  // category labels for the header. Keeping these in a closure preserves purity.
  const categories = data.categories
  const colorByIndex = new Map<number, string | undefined>()
  data.series.forEach((current, seriesIndex) => {
    colorByIndex.set(seriesIndex, current.color)
  })

  const tooltipFormatter = function (this: Point): string {
    const view = this as unknown as SharedTooltipThis
    const points: TooltipPointView[] = view.points ?? (view.series ? [{ series: view.series, y: view.y }] : [])

    // Fixed reference-calibrated sizes in CSS px, matched to the 800px reference frame. The
    // reference's HTML tooltip is fixed-px (it does not scale with chart width), so these stay
    // constant — scaling them with width only caused resize-jitter that diverged from the reference.
    const padT = 14,
      padR = 17,
      padB = 14,
      padL = 17
    const rowFs = 25.5
    const dateFs = 20
    const dot = 20
    const gap = 9
    const headGap = 2
    const minW = 336 // fixed card width so every date's card matches the widest (11.06); avoids per-date width jitter

    const index = typeof view.x === 'number' ? view.x : Number(view.x)
    const dateLabel = categories[index] ?? String(view.x ?? '')

    const header =
      `<div style="font-size:${dateFs}px;line-height:1.1;font-weight:400;margin-bottom:${headGap}px;color:#3C4043">` +
      `${escapeHtml(dateLabel)}</div>`

    const rows = points
      .filter((point) => point.y !== null && point.y !== undefined)
      .map((point) => {
        const bullet = colorByIndex.get(point.series.index ?? -1) ?? colorToString(point.series.color)
        // tooltip shows bare numbers (units live on the axes); locked by buildOption.test.ts (asserts no `$`/`%`)
        const value = formatValue(point.y)
        return (
          `<div style="line-height:1.2;white-space:nowrap">` +
          `<span style="display:inline-block;width:${dot}px;height:${dot}px;border-radius:${+(dot / 2).toFixed(2)}px;background:${bullet};vertical-align:middle;margin-right:${gap}px"></span>` +
          `<span style="color:#5F6368">${escapeHtml(point.series.name)}: </span>` +
          `<b>${value}</b>` +
          `</div>`
        )
      })
      .join('')

    return (
      `<div style="padding:${padT}px ${padR}px ${padB}px ${padL}px;font-size:${rowFs}px;box-sizing:border-box;min-width:${minW}px">` +
      header +
      rows +
      `</div>`
    )
  }

  return {
    chart: {
      plotBackgroundColor,
      backgroundColor: '#FCEBEB',
      plotBorderWidth: 1,
      plotBorderColor: '#CDCDCB',
      animation: { duration: animationDuration },
      style: { fontFamily: 'Inter, system-ui, -apple-system, Roboto, sans-serif' },
      spacing: [0, 8, 6, 8],
      marginTop: 16,
      marginBottom: 110,
      // keep the plot inset proportional to the reference plot box (left ~13.78%, right margin ~12.28% of chart width) at any render width
      events: {
        render(this: import('highcharts').Chart) {
          const w = this.chartWidth
          // 0.1378 = left-margin ratio reverse-engineered from the 800px reference frame's plot insets.
          const ml = Math.round(w * 0.1378)
          // 0.1228 = right-margin ratio, same reference source.
          const mr = Math.round(w * 0.1228)
          if (Math.abs(this.plotLeft - ml) > 1 || Math.abs(w - this.plotLeft - this.plotWidth - mr) > 1) {
            this.update({ chart: { marginLeft: ml, marginRight: mr } }, true, false, false)
          }
        },
      },
    },
    title: options?.title
      ? { text: options.title, align: 'left', style: { fontSize: '16px', fontWeight: '600', color: '#1F2933' } }
      : { text: undefined },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: {
      type: 'category',
      categories: data.categories,
      crosshair: false,
      lineColor: '#E6E6E6',
      tickWidth: 0,
      labels: { enabled: false },
    },
    yAxis,
    tooltip: {
      shared: true,
      useHTML: true,
      backgroundColor: '#ffffff',
      borderColor: '#ffffff',
      borderRadius: 6,
      borderWidth: 0,
      padding: 0,
      shadow: { color: 'rgba(0,0,0,0.35)', offsetX: 0, offsetY: 4, width: 8, opacity: 0.7 },
      style: { color: '#3C4043', fontSize: '25px' },
      formatter: tooltipFormatter,
      // Reference tooltip = Chart.js position:'average' + a 400ms easeOutQuart glide (CSS, on the
      // outside container). The card sits BESIDE the hovered category (x = anchor +/- gap, so the hovered
      // points stay visible), y = mean of the shared points' y; it PARKS there and glides only between
      // anchors (no caret). Middle category falls back to centering (reference 12.06 does the same).
      // outside:true => Highcharts writes left/top on .highcharts-tooltip-container each move (bypassing its own
      // Zeno tween) so the CSS transition can ease it; animation:false stops HC's tween from fighting the CSS.
      outside: true,
      animation: false,
      followPointer: false,
      positioner: function (
        this: import('highcharts').Tooltip,
        labelWidth: number,
        labelHeight: number,
        point: { plotX: number; plotY: number },
      ) {
        const chart = this.chart
        const pl = chart.plotLeft,
          pt = chart.plotTop,
          pw = chart.plotWidth,
          ph = chart.plotHeight
        // Chart.js-'average' anchor: point.plotX is the hovered category's x, but for shared multi-point
        // hovers Highcharts feeds the MOUSE chartY as point.plotY — so average the hovered points ourselves.
        // The anchor is a pure function of the points (the cursor only SELECTS the category): the card
        // parks per category and the CSS glide animates only between anchors.
        const hover = (chart as unknown as { hoverPoints?: { plotY?: number | null }[] | null }).hoverPoints
        const withY = hover?.filter((p): p is { plotY: number } => Number.isFinite(p.plotY)) ?? []
        const ax = pl + point.plotX
        const ay = withY.length > 0 ? pt + withY.reduce((sum, p) => sum + p.plotY, 0) / withY.length : pt + point.plotY
        // Place the card BESIDE the anchor so the hovered points stay visible. Re-measured from the
        // reference frames against the true BAND-CENTER anchors (plotX = plotWidth*(i+0.5)/N): the
        // anchor->card-edge gap is 30-33px across the 11.06/13.06/14.06 visits -> GAP 31. Prefer the
        // right side; when the full gap does not fit, slide the card back to the plot edge as long as
        // the anchor keeps MIN_CLEAR px of clearance (the hover marker stays visible); mirror on the
        // left; when neither side can clear the anchor (the middle category) center on it - the
        // reference's 12.06 card is centered too. Vertically: mean of the points, clamped to the plot.
        const GAP = 31
        const MIN_CLEAR = 12
        // The right bound is the CHART edge, not the plot edge: the right margin is empty (axis labels
        // all live in the LEFT margin), so a card may overhang the plot into it. This is what lets the
        // MIDDLE category (which cannot keep the gap inside the plot on either side) sit beside its
        // points instead of covering them. Preference: full gap right > full gap left > reduced-gap
        // slide right > slide left > center (only when nothing can clear the anchor).
        const rightX = Math.min(ax + GAP, chart.chartWidth - 8 - labelWidth)
        const leftX = Math.max(ax - GAP - labelWidth, pl)
        const rightOk = rightX >= ax + MIN_CLEAR
        const leftOk = leftX + labelWidth <= ax - MIN_CLEAR
        let x: number
        if (rightOk && rightX === ax + GAP) x = rightX
        else if (leftOk && leftX === ax - GAP - labelWidth) x = leftX
        else if (rightOk) x = rightX
        else if (leftOk) x = leftX
        else x = Math.max(pl, Math.min(ax - labelWidth / 2, pl + pw - labelWidth))
        const y = Math.max(pt, Math.min(ay - labelHeight / 2, pt + ph - labelHeight))
        // outside:true positions a CONTAINER whose top-left sits INSET px outside the visible white card
        // (Highcharts' shadow allowance, measured = 16). Subtract it so the card lands exactly where we clamped.
        // Always un-hide on show/move: mouseleave adds '.leaving' (fade-to-center); the positioner runs on
        // every show, so removing it here reliably restores a reused container (a re-hover after a full
        // hide otherwise stayed invisible because the mouseenter reset could miss the container).
        const ttc = (this as unknown as { container?: HTMLElement }).container
        if (ttc) ttc.classList.remove('leaving')
        // 16 = Highcharts' outside-container shadow allowance (measured), subtracted so the visible card lands where we clamped.
        const INSET = 16
        return { x: x - INSET, y: y - INSET }
      },
    },
    plotOptions: {
      series: {
        animation: { duration: animationDuration },
        lineWidth: 2,
        marker: {
          enabled: false,
          radius: 6,
          lineColor: '#ffffff',
          lineWidth: 0,
          states: { hover: { enabled: true, radiusPlus: -2, lineWidthPlus: 2 } },
        },
        states: { hover: { lineWidthPlus: 0, halo: { size: 20, opacity: 0.28 } } },
      },
    },
    series,
  }
}
