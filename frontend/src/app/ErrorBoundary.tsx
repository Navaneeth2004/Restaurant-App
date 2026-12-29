import { Component, ErrorInfo, ReactNode } from 'react';

interface State { failed: boolean }

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn('Unhandled UI error', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-app bg-surface flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-white font-bold">Something went wrong</p>
        <p className="text-zinc-500 text-sm">Reload the page to continue. Orders already sent are safe on the server, and any saved on this phone stay there and go out when you are back online.</p>
        <button type="button" className="btn btn-brand" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
