import { Component } from "react";
import "./ErrorBoundary.css";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled application error:", error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="app-error" role="alert">
        <div className="app-error-card">
          <span className="app-error-mark">!</span>
          <h1>Something went wrong</h1>
          <p className="app-error-detail">{String(error?.message || error)}</p>
          <p className="app-error-hint">The page was stopped to keep the app stable. Reload to continue, or head back to your workspace.</p>
          <div className="app-error-actions">
            <button className="app-error-button primary" onClick={() => { this.setState({ error: null }); window.location.reload(); }}>Reload page</button>
            <a className="app-error-button" href="/dashboard">Back to dashboard</a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
