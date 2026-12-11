import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="surface max-w-lg w-full rounded-2xl p-8 border border-[var(--border-default)] shadow-[var(--shadow-lg)] bg-[var(--bg-surface)]">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500 border border-rose-500/20">
              <AlertCircle size={28} />
            </div>

            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              {this.props.fallbackTitle || 'Something went wrong'}
            </h2>

            <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
              The application encountered an unexpected display issue while rendering this section.
            </p>

            {this.state.error?.message && (
              <div className="mt-4 rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 text-left font-mono text-xs text-rose-600 dark:text-rose-400 max-h-32 overflow-y-auto">
                {this.state.error.message}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.reload();
                }}
                className="button-primary !px-4 !py-2.5 text-xs"
              >
                <RotateCcw size={14} />
                <span>Reload Page</span>
              </button>

              <Link
                to="/"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="button-secondary !px-4 !py-2.5 text-xs"
              >
                <Home size={14} />
                <span>Go Home</span>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
