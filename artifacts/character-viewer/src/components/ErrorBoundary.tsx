import { Component, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error boundary to catch rendering errors and prevent full page crashes.
 * Especially important for handling auth-related errors gracefully.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: unknown) {
    console.error("[ErrorBoundary] Caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-slate-900 border border-amber-500/30 rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-6 h-6 text-amber-400" />
              <h1 className="text-xl font-display font-bold text-amber-50">
                Something went wrong
              </h1>
            </div>
            <p className="text-sm text-slate-300 mb-4">
              The character viewer encountered an error. Please try refreshing the page.
            </p>
            {this.state.error && (
              <details className="text-xs text-slate-400 bg-slate-950 rounded p-3 mb-4">
                <summary className="cursor-pointer font-semibold mb-2">Error details</summary>
                <pre className="whitespace-pre-wrap break-words">
                  {this.state.error.message}
                </pre>
              </details>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded bg-amber-600 text-white font-display text-sm uppercase tracking-wider hover:bg-amber-700 transition"
              >
                Reload page
              </button>
              <button
                onClick={() => (window.location.href = "/")}
                className="px-4 py-2 rounded border border-amber-500/30 text-amber-100 font-display text-sm uppercase tracking-wider hover:bg-amber-500/10 transition"
              >
                Go to home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
