import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, HelpCircle, Menu, Moon, Search, Sun } from 'lucide-react';
import { useData } from '../../context/DataContext.jsx';
import { formatRupiah, labelPeriode } from '../../utils/format.js';

export default function Topbar({ title, onMenu, theme, onTheme }) {
  const { periodeUrut, periodeAktif, setPeriodeAktif, riwayatSemua: riwayat, bukaPelanggan } = useData();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  // indeks pencarian: data terakhir tiap IDPEL
  const indeks = useMemo(() => {
    const out = [];
    for (const [idpel, h] of riwayat) {
      const last = [...h.keys()].sort().pop();
      const r = h.get(last);
      out.push({ idpel, nama: r.nama, alamat: r.alamat, last, rptag: r.rptag, cari: `${idpel} ${r.nama} ${r.alamat}`.toLowerCase() });
    }
    return out;
  }, [riwayat]);

  const hasil = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return indeks.filter((x) => x.cari.includes(s)).slice(0, 8);
  }, [q, indeks]);

  useEffect(() => {
    const h = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    // pintasan "/" untuk fokus ke kotak cari
    const k = (e) => {
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      if (ctrlK || (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName))) {
        e.preventDefault();
        boxRef.current?.querySelector('input')?.focus();
      }
    };
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', k);
    };
  }, []);

  const pilih = (idpel) => {
    bukaPelanggan(idpel);
    setOpen(false);
    setQ('');
  };

  return (
    <header className="topbar">
      <button className="btn btn-ghost btn-icon menu-toggle" onClick={onMenu} aria-label="Buka menu">
        <Menu size={18} />
      </button>
      <h1>{title}</h1>
      <div className="spacer" />
      <div className="search-box" ref={boxRef} id="cari-pelanggan">
        <Search size={16} />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Enter' && hasil[0] && pilih(hasil[0].idpel)}
          placeholder="Cari pelanggan (IDPEL / nama / alamat)  ·  Ctrl+K"
          aria-label="Cari pelanggan"
        />
        {open && q.trim().length >= 2 && (
          <div className="search-results">
            {hasil.length ? (
              hasil.map((x) => (
                <button key={x.idpel} className="search-item" onClick={() => pilih(x.idpel)}>
                  <span className="mono">{x.idpel}</span> · <b>{x.nama}</b>
                  <small>
                    {x.alamat} · terakhir {labelPeriode(x.last)} · {formatRupiah(x.rptag)}
                  </small>
                </button>
              ))
            ) : (
              <div className="search-item muted">Tidak ditemukan di data tunggakan</div>
            )}
          </div>
        )}
      </div>
      {periodeUrut.length > 0 && (
        <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }} title="Bulan data yang sedang dilihat">
          <CalendarDays size={16} className="muted" />
          <select className="select" value={periodeAktif} onChange={(e) => setPeriodeAktif(e.target.value)} aria-label="Periode aktif">
            {[...periodeUrut].reverse().map((p) => (
              <option key={p} value={p}>
                {labelPeriode(p)}
              </option>
            ))}
          </select>
        </label>
      )}
      <button className="btn btn-ghost btn-sm" onClick={() => window.dispatchEvent(new Event('buka-tur'))} title="Tur singkat cara memakai aplikasi">
        <HelpCircle size={16} /> Bantuan
      </button>
      <button className="btn btn-ghost btn-icon" onClick={onTheme} aria-label="Ganti tema terang/gelap" title="Tema terang/gelap">
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </header>
  );
}
