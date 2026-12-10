import { useEffect, useState } from 'react';
import { X, ArrowRight, ArrowLeft } from 'lucide-react';
import { LANGKAH } from '../../features/panduan/langkah.js';
import { bacaLokal, tulisLokal } from '../../utils/storage.js';

/** Tur singkat 5 langkah. Muncul otomatis sekali di kunjungan pertama, bisa dibuka lagi dari tombol Bantuan. */
export default function TurSingkat({ navigate }) {
  const [buka, setBuka] = useState(() => !bacaLokal('pln_tur_selesai', false));
  const [i, setI] = useState(0);

  useEffect(() => {
    const h = () => {
      setI(0);
      setBuka(true);
    };
    window.addEventListener('buka-tur', h);
    return () => window.removeEventListener('buka-tur', h);
  }, []);

  useEffect(() => {
    if (!buka) return;
    const k = (e) => e.key === 'Escape' && tutup();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const tutup = () => {
    setBuka(false);
    tulisLokal('pln_tur_selesai', true);
  };

  if (!buka) return null;
  const l = LANGKAH[i];
  const akhir = i === LANGKAH.length - 1;
  return (
    <>
      <div className="drawer-backdrop" style={{ zIndex: 400 }} onClick={tutup} />
      <div className="tur" role="dialog" aria-modal="true" aria-label="Tur singkat">
        <button className="btn btn-ghost btn-icon" onClick={tutup} aria-label="Tutup tur" style={{ position: 'absolute', right: 14, top: 14 }}>
          <X size={16} />
        </button>
        <div className="eyebrow">
          Langkah {i + 1} dari {LANGKAH.length}
        </div>
        <div className="tur-icon">
          <l.icon size={30} />
        </div>
        <h3 style={{ margin: '4px 0 6px', fontSize: 20 }}>{l.judul}</h3>
        <p className="muted" style={{ margin: 0, fontSize: 14.5 }}>
          {l.isi}
        </p>
        <div className="tur-dots">
          {LANGKAH.map((_, j) => (
            <i key={j} className={j === i ? 'on' : ''} onClick={() => setI(j)} />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={tutup}>
            Lewati
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            {i > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => setI(i - 1)}>
                <ArrowLeft size={14} /> Kembali
              </button>
            )}
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                navigate(l.ke);
                tutup();
              }}
            >
              {l.tombol}
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => (akhir ? tutup() : setI(i + 1))}>
              {akhir ? 'Selesai' : 'Berikutnya'} {!akhir && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
