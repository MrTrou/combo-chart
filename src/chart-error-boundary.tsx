import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}
interface State {
  hasError: boolean
}

export class ChartErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn('[ComboChart] render failed; showing fallback:', error, info.componentStack)
  }

  override render(): ReactNode {
    if (this.state.hasError) return this.props.fallback ?? <div role="alert">Chart unavailable.</div>
    return this.props.children
  }
}
