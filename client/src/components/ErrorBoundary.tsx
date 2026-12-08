import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
}

class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(): State {
    return { hasError: true };
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main
        className="error-boundary"
        style={{
          minHeight: "100dvh",
          padding: "32px",
          display: "grid",
          placeItems: "center",
          background: "var(--bg)",
          color: "var(--ink)",
        }}
      >
        <div style={{ maxWidth: 480, textAlign: "center" }}>
          <AlertTriangle
            size={40}
            aria-hidden="true"
            style={{ margin: "0 auto 20px", color: "var(--danger)" }}
          />
          <h1 style={{ fontSize: 24, marginBottom: 12 }}>
            This page couldn’t load
          </h1>
          <p
            style={{ marginBottom: 24, color: "var(--ink-2)", lineHeight: 1.6 }}
          >
            Your saved work is safe. Reload the page to reconnect, or try again
            in a moment.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            <RotateCcw size={16} aria-hidden="true" /> Reload page
          </button>
        </div>
      </main>
    );
  }
}
export default ErrorBoundary;
