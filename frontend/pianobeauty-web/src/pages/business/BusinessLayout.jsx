import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import './Business.css';

export default function BusinessLayout({
  title,
  state,
  children,
  className = '',
  hideRefresh = false,
}) {
  return (
    <div className={`business-shell ${className}`}>
      <Sidebar />
      <main className="business-main">
        <Header />
        <section className="business-content">
          <div className="business-heading">
            <h1>{title}</h1>
            {!hideRefresh && (
              <button
                onClick={state.load}
                disabled={state.busy}
              >
                Làm mới
              </button>
            )}
          </div>
          {state.error && (
            <p
              role="alert"
              className="business-error"
            >
              {state.error}
            </p>
          )}
          {state.busy && <UnifiedLoading message="Đang tải dữ liệu..." />}
          <fieldset
            disabled={state.busy}
            className="business-body"
          >
            {children}
          </fieldset>
        </section>
      </main>
    </div>
  );
}
