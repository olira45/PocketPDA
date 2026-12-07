import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link, Route, Switch, useLocation } from 'wouter';
import { ArrowLeft, BookOpen } from 'lucide-react';
import Library from './pages/Library';
import Pda from './pages/Pda';
import Reader from './pages/Reader';
import { I18nProvider } from './lib/i18n';
import { ThemeProvider } from './lib/theme';

class ErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('App error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#e2dfd3] bg-[#fffdf7] p-8 text-[#263e37] shadow-sm">
          <h1 className="font-display text-2xl">Something went wrong</h1>
          <p className="mt-2 text-xs opacity-75">{this.state.error.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-5 rounded-full bg-[#45695a] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function NotFound() {
  return (
    <main className="grid min-h-[100dvh] place-items-center px-6 text-center">
      <div>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#dfe5cd] text-[#557567]">
          <BookOpen size={24} />
        </div>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[.18em] text-[#71817a]">A page misplaced</p>
        <h1 className="font-display mt-2 text-4xl">Not on this shelf.</h1>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#45695a] px-5 py-3 text-sm font-semibold text-white no-underline"
        >
          <ArrowLeft size={16} /> Back to Pocket PDA
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <RoutedErrorBoundary>
          <Switch>
            <Route path="/" component={Pda} />
            <Route path="/pda" component={Pda} />
            <Route path="/library" component={Library} />
            <Route path="/read/:id" component={Reader} />
            <Route component={NotFound} />
          </Switch>
        </RoutedErrorBoundary>
      </I18nProvider>
    </ThemeProvider>
  );
}
