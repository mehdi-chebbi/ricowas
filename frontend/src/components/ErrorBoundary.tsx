import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Top-level error boundary. Catches render-time errors anywhere in the tree
 * and shows a fallback UI instead of a white screen. The user can reload the
 * page to recover. Errors are also logged to the console for debugging.
 *
 * Note: error boundaries do NOT catch errors in event handlers, async code,
 * or errors thrown during server-side rendering — only during React render.
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught render error:', error, errorInfo);
  }

  handleReload = (): void => {
    // Reset state + hard reload to clear any corrupted client state.
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    const error = this.state.error;
    const isDev = import.meta.env.DEV;

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm w-full max-w-md p-8 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>

          <h1 className="text-base font-semibold text-slate-800 mb-1">
            Une erreur est survenue
          </h1>
          <p className="text-sm text-slate-500 mb-5">
            L'application a rencontré un problème inattendu. Rechargez la page pour continuer.
          </p>

          {isDev && error && (
            <details className="mb-5 text-left">
              <summary className="text-xs font-medium text-slate-500 cursor-pointer hover:text-slate-700">
                Détails (développement)
              </summary>
              <pre className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-red-600 overflow-x-auto whitespace-pre-wrap break-words">
                {error.name}: {error.message}
              </pre>
            </details>
          )}

          <button
            onClick={this.handleReload}
            className="w-full px-5 py-2.5 text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg transition-all hover:shadow-md hover:shadow-brand-500/20"
          >
            Recharger la page
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
