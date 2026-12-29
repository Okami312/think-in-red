import { Component, type ErrorInfo, type ReactNode } from "react"
import { ServerErrorPage } from "@/pages/server-error-page"

type State = { hasError: boolean }

/** Catches render/lifecycle failures below it and replaces the white screen with the branded 500 page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(_error: Error): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ThinkInRed render error", error, info)
  }

  private reset = () => this.setState({ hasError: false })

  render() {
    return this.state.hasError ? <ServerErrorPage onRetry={this.reset} /> : this.props.children
  }
}
