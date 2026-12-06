import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  error: Error | null
}

/**
 * Последна защита срещу бял екран. Не показва stack trace на играча,
 * но логва грешката за debug.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Неочаквана грешка в приложението', error, info.componentStack)
  }

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <main
          style={{
            minHeight: '100svh',
            display: 'grid',
            placeContent: 'center',
            gap: '1rem',
            padding: '2rem',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h1>Нещо се обърка</h1>
          <p>Презареди страницата. Ако проблемът остане, това е бъг.</p>
        </main>
      )
    }

    return this.props.children
  }
}
