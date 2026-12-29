import { Component, ErrorInfo, ReactNode } from 'react';
import { isOnline } from 'lib/offline/connection';

interface Props { children: ReactNode; /** A different key (another screen opened) clears the error. */ resetKey: string }
interface State { failed: boolean; key: string }

/**
 * Around the open screen only. If a screen cannot load or crashes, the top bar and every other screen keep working.
 * The usual cause is a screen opened for the first time with no internet: its file was never downloaded.
 */
export default class ScreenBoundary extends Component<Props, State> {
  state: State = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> { return { failed: true }; }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn('Unhandled UI error', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const offline = !isOnline();
    return (
      <div role="alert" className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-white font-semibold text-sm">{offline ? 'This screen needs the internet' : 'This screen had a problem'}</p>
        <p className="text-zinc-500 text-xs max-w-xs">
          {offline ? 'It has not been opened on this device yet, so it cannot load without the connection. Your other screens still work.' : 'Try again. If it keeps happening, tell support what you were doing.'}
        </p>
        <button type="button" className="btn btn-brand" onClick={() => this.setState({ failed: false })}>Try again</button>
      </div>
    );
  }
}
