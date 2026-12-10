import { useEffect, useMemo, useState } from 'react';
import Sidebar from './components/layout/Sidebar.jsx';
import Topbar from './components/layout/Topbar.jsx';
import FilterBar from './components/layout/FilterBar.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import PelangganDrawer from './features/pelanggan/PelangganDrawer.jsx';
import TurSingkat from './components/layout/TurSingkat.jsx';
import { MENU, SEMUA_FITUR } from './features/index.js';
import { useData } from './context/DataContext.jsx';
import { useTheme } from './context/ThemeContext.jsx';
import { daftarTO } from './utils/analytics.js';
import { formatAngka } from './utils/format.js';

// Navigasi memakai hash (#/to, #/yarling, ...) supaya halaman tetap saat di-refresh
const bacaHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return SEMUA_FITUR.some((f) => f.id === id) ? id : 'dashboard';
};

// halaman yang tidak memakai filter data
const TANPA_FILTER = new Set(['data', 'pengaturan', 'panduan']);

export default function App() {
  const [page, setPage] = useState(bacaHash);
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggle } = useTheme();
  const { aktif, settings, periodeUrut } = useData();

  useEffect(() => {
    const h = () => {
      setPage(bacaHash());
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  const navigate = (id) => {
    window.location.hash = `#/${id}`;
  };

  const counts = useMemo(() => {
    if (!aktif.length) return {};
    return {
      to: formatAngka(daftarTO(aktif, settings).length),
      'rupiah-besar': formatAngka(aktif.filter((r) => r.rptag >= settings.rpBesarMin).length),
      kunjungan: formatAngka(aktif.filter((r) => !r.instansi && r.tingkat === 'tinggi').length)
    };
  }, [aktif, settings]);

  const fitur = SEMUA_FITUR.find((f) => f.id === page) || SEMUA_FITUR[0];
  const Page = fitur.page;

  return (
    <div className="app">
      <Sidebar menu={MENU} current={page} onNavigate={navigate} open={menuOpen} counts={counts} />
      {menuOpen && <div className="drawer-backdrop" style={{ zIndex: 99 }} onClick={() => setMenuOpen(false)} />}
      <div className="main">
        <Topbar title={fitur.label} onMenu={() => setMenuOpen(true)} theme={theme} onTheme={toggle} />
        <main className="content">
          {!TANPA_FILTER.has(page) && periodeUrut.length > 0 && <FilterBar />}
          <ErrorBoundary resetKey={page}>
            <Page key={page} navigate={navigate} />
          </ErrorBoundary>
        </main>
      </div>
      <PelangganDrawer />
      <TurSingkat navigate={navigate} />
    </div>
  );
}
