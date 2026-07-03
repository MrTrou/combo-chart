import { describe, expect, it } from 'vitest'

import { ChartErrorBoundary } from '../src/chart-error-boundary'

describe('ChartErrorBoundary', () => {
  it('flips to the error state when a child throws', () => {
    expect(ChartErrorBoundary.getDerivedStateFromError()).toEqual({ hasError: true })
  })
})
