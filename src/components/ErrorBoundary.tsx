import { Component } from "react";
import type { ReactNode } from "react";

type Props = { children: ReactNode };
type State = { hasError: boolean; error?: any };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  componentDidCatch(error: any, info: any) {
    console.error("ErrorBoundary caught an error:", error, info);
  }
  handleReload = () => {
    this.setState({ hasError: false, error: undefined });
    location.reload();
  };
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24 }}>
          <div className="card" style={{ maxWidth: 700, margin: "40px auto" }}>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Something went wrong.</div>
            <div style={{ color: "#64748b", fontSize: 14, marginBottom: 12 }}>
              The UI hit an unexpected error. Try reloading the page. If the problem persists, check the last change.
            </div>
            <pre style={{ background: "#f8fafc", border: "1px solid #e5e7eb", padding: 12, borderRadius: 8, overflow: "auto" }}>
              {String(this.state.error)}
            </pre>
            <button className="hd-btn" onClick={this.handleReload} style={{ marginTop: 12 }}>Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
