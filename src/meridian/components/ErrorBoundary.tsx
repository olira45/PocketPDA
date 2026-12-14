import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error?.message || 'Unexpected application error'};
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Meridian OS boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#05070B] p-6 text-slate-100">
          <div className="max-w-md space-y-4 border border-slate-800 bg-[#111827] p-6">
            <h1 className="font-display text-lg font-semibold text-white">
              Meridian OS Recovery
            </h1>
            <p className="text-xs leading-relaxed text-slate-300">
              Your local offline records remain safe in IndexedDB. Tap below to reload the workspace.
            </p>
            <div className="max-h-24 overflow-y-auto bg-slate-950 p-2.5 font-mono text-[11px] text-amber-300">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({hasError: false, message: ''});
                window.location.reload();
              }}
              className="h-10 bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Reload Meridian OS
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
