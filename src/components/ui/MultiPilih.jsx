import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

/**
 * Dropdown pilih banyak dengan kotak cari.
 * options: string[] atau {value, label}[]; value: array terpilih.
 */
export default function MultiPilih({ label, options, value = [], onChange, kosong = 'Semua', lebar = 260 }) {
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef(null);

  const opsi = useMemo(() => options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) })), [options]);
  const tampil = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? opsi.filter((o) => o.label.toLowerCase().includes(s)) : opsi;
  }, [opsi, q]);

  useEffect(() => {
    if (!buka) return undefined;
    const klik = (e) => ref.current && !ref.current.contains(e.target) && setBuka(false);
    const esc = (e) => e.key === 'Escape' && setBuka(false);
    document.addEventListener('mousedown', klik);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', klik);
      document.removeEventListener('keydown', esc);
    };
  }, [buka]);

  const pilih = new Set(value.map(String));
  const toggle = (v) => onChange(pilih.has(String(v)) ? value.filter((x) => String(x) !== String(v)) : [...value, v]);
  const teks = !value.length ? kosong : value.length === 1 ? opsi.find((o) => String(o.value) === String(value[0]))?.label ?? value[0] : `${value.length} dipilih`;

  return (
    <div className="multi" ref={ref}>
      <span className="multi-lbl">{label}</span>
      <button type="button" className={`multi-btn ${value.length ? 'on' : ''}`} onClick={() => setBuka(!buka)} aria-expanded={buka} aria-haspopup="listbox">
        <span className="multi-teks">{teks}</span>
        <ChevronDown size={15} />
      </button>
      {buka && (
        <div className="multi-pop" style={{ width: lebar }} role="listbox" aria-multiselectable="true">
          {opsi.length > 7 && (
            <div className="multi-cari">
              <Search size={14} />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Cari ${label.toLowerCase()}…`} />
            </div>
          )}
          <div className="multi-list">
            {tampil.map((o) => (
              <button type="button" key={o.value} role="option" aria-selected={pilih.has(String(o.value))} className="multi-item" onClick={() => toggle(o.value)}>
                <span className={`multi-cek ${pilih.has(String(o.value)) ? 'on' : ''}`}>{pilih.has(String(o.value)) && <Check size={12} />}</span>
                <span>{o.label}</span>
              </button>
            ))}
            {!tampil.length && <div className="muted" style={{ padding: 10, fontSize: 13 }}>Tidak ada yang cocok</div>}
          </div>
          <div className="multi-aksi">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([])}>
              Kosongkan
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setBuka(false)}>
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
