import React from 'react';

/**
 * ErrorBoundary - bắt lỗi render ở subtree thay vì để React unmount toàn bộ app.
 * Hiển thị 1 error box với chi tiết để dev dễ debug (đặc biệt là các lỗi gây
 * "trắng màn" do React 18 unmount khi gặp uncaught error).
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Log đầy đủ ra console cho dev
    console.error('[ErrorBoundary] Caught error:', error, info);
    this.setState({ info });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null, info: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { error, info } = this.state;
    const stack = error && error.stack ? error.stack : '';
    const componentStack = info && info.componentStack ? info.componentStack : '';
    const path = typeof window !== 'undefined' ? window.location.pathname : '';

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#f1f5f9',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 880,
            width: '100%',
            background: '#fff',
            border: '1px solid #fecaca',
            borderLeft: '5px solid #dc2626',
            borderRadius: 12,
            padding: 24,
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: '#fee2e2',
                color: '#b91c1c',
                display: 'grid',
                placeItems: 'center',
                fontSize: 20,
                fontWeight: 800,
              }}
            >
              !
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, color: '#991b1b' }}>
                Đã xảy ra lỗi khi hiển thị trang
              </h1>
              <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
                Đường dẫn: <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>
                  {path}
                </code>
              </p>
            </div>
          </div>

          {error && (
            <div
              style={{
                background: '#fff1f2',
                border: '1px solid #fecaca',
                borderRadius: 8,
                padding: 12,
                marginBottom: 12,
              }}
            >
              <div style={{ fontSize: 12, color: '#b91c1c', fontWeight: 700, marginBottom: 4 }}>
                {error.name}: {error.message}
              </div>
            </div>
          )}

          {stack && (
            <details style={{ marginBottom: 8 }}>
              <summary
                style={{
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#475569',
                  padding: '6px 0',
                }}
              >
                Stack trace
              </summary>
              <pre
                style={{
                  background: '#0f172a',
                  color: '#e2e8f0',
                  padding: 12,
                  borderRadius: 8,
                  fontSize: 11,
                  overflow: 'auto',
                  maxHeight: 240,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {stack}
              </pre>
            </details>
          )}

          {componentStack && (
            <details style={{ marginBottom: 16 }}>
              <summary
                style={{
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#475569',
                  padding: '6px 0',
                }}
              >
                Component stack
              </summary>
              <pre
                style={{
                  background: '#0f172a',
                  color: '#cbd5e1',
                  padding: 12,
                  borderRadius: 8,
                  fontSize: 11,
                  overflow: 'auto',
                  maxHeight: 200,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {componentStack}
              </pre>
            </details>
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={this.handleReset}
              style={{
                padding: '8px 14px',
                background: '#fff',
                border: '1px solid #cbd5e1',
                borderRadius: 8,
                color: '#334155',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                padding: '8px 14px',
                background: '#dc2626',
                border: '1px solid #dc2626',
                borderRadius: 8,
                color: '#fff',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              Tải lại trang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
