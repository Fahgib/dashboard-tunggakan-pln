import { Component } from 'react';

/** Penangkap error: kalau satu halaman error, aplikasi tidak blank putih. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('[Dashboard PLN] Error:', error, info);
  }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" style={{ padding: 28, margin: 24 }}>
        <h3 style={{ marginTop: 0 }}>Terjadi kesalahan saat menampilkan halaman ini</h3>
        <p className="muted">{String(this.state.error?.message || this.state.error)}</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={() => this.setState({ error: null })}>
            Coba lagi
          </button>
          <button className="btn btn-ghost" onClick={() => (window.location.hash = '#/data')}>
            Buka Kelola Data
          </button>
        </div>
      </div>
    );
  }
}
