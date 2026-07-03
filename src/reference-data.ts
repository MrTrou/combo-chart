import type { ChartData } from './types'

/**
 * The four reference series, reverse-engineered from the demo recording.
 *
 * Colors and axis ranges are *starting points* kept here in the data layer (not
 * in `buildOption`) so they are trivial to tune later. NOTE: nothing in the
 * rendering path depends on this exact dataset — `<ComboChart>` renders any N
 * series from a {@link ChartData}; this is simply the shipped example.
 *
 * Anchor values that must match the recording:
 *   Cost (12.06) = 44.36 · CPA (12.06) = 1.23 ·
 *   ROI confirmed (12.06) = 161.47, (14.06) = 357.25 · Conversions (12.06) = 36
 */
export const referenceData: ChartData = {
  categories: ['10.06.2026', '11.06.2026', '12.06.2026', '13.06.2026', '14.06.2026'],
  series: [
    {
      name: 'Cost',
      type: 'areaspline',
      // pale lemon fill in the recording (top edge ~#FFF39C, fill ~#FCECBB), not a saturated gold
      color: '#FFF39C',
      unit: '$',
      yAxis: 0,
      // max 75 matches the reference's Cost axis scale (peak ~85% of the plot box, pink headroom above)
      yAxisMax: 75,
      // 14.06 = 63.75: at the correct max the whole Cost curve rides up onto the reference, while the
      // tooltip-locked 12.06 = 44.36 stays in place (the earlier 66 + max-77 masked a wrong axis scale)
      data: [2.04, 25.85, 44.36, 55.65, 63.75],
    },
    {
      name: 'CPA',
      type: 'bar',
      color: '#356FFD',
      unit: '$',
      yAxis: 1,
      // same $ range as Cost: the ~$1 values render as tiny baseline nubs (~5px), as in the reference
      yAxisMax: 80,
      // SoT for CPA: frozen approved render values — tests follow this dataset (do not edit data to satisfy a test)
      data: [0.68, 0.86, 1.23, 0.79, 0.71],
    },
    {
      name: 'ROI confirmed',
      type: 'spline',
      color: '#0C8400',
      // verified from the reference: the ROI hover marker fill is a brighter green than its line (#0C8400)
      markerColor: '#35BF00',
      unit: '%',
      yAxis: 2,
      yAxisMax: 763,
      // bolder stroke: green spline ~1.7x the other lines (reference core measures ~5px)
      lineWidth: 5,
      // the spline brightens to #3BC201 where it dips below ~75 (the day-4 trough); above that it stays #0C8400
      zones: [{ value: 75, color: '#3BC201' }, { color: '#0C8400' }],
      // high on the left, descends to the 13.06 minimum, then rises to the 357 peak
      data: [610.78, 180.5, 161.47, 56.33, 357.25],
    },
    {
      name: 'Conversions',
      type: 'line',
      color: '#B500FE',
      unit: '',
      yAxis: 3,
      yAxisMax: 124,
      symbol: 'square',
      // ascending from near the baseline toward the top-right; 13.06=70 & 14.06=90 tuned to match the
      // reference's rendered peak (its purple endpoint sits ~27px higher than a naive 82 implies at max 124)
      data: [3, 30, 36, 70, 90],
    },
  ],
}
