import { useMemo, useState } from 'react';
import { PRIORITAS } from '../../config/settings.js';
import { formatAngka, formatRupiahSingkat } from '../../utils/format.js';

// =====================================================================
//  PERINGKAT KECAMATAN — paling atas = paling banyak prioritas Tinggi.
//  Klik baris untuk menyaring peta & daftar kunjungan.
// =====================================================================

export default function PeringkatKecamatan({ rows, sudah, terpilih, onPilih, label = 'Kecamatan' }) {
  const [semua, setSemua] = useState(false);

  const data = useMemo(() => {
    const m = new Map();
    for (const r of rows) {
      const k = r.wilayah || 'LAINNYA';
      if (!m.has(k)) m.set(k, { key: k, plg: 0, rp: 0, tinggi: 0, sedang: 0, target: 0, dikunjungi: 0 });
      const g = m.get(k);
      g.plg++;
      g.rp += r.rptag;
      if (r.tingkat === 'tinggi') g.tinggi++;
      if (r.tingkat === 'sedang') g.sedang++;
      if (r.tingkat !== 'rendah') {
        g.target++;
        if (sudah(r)) g.dikunjungi++;
      }
    }
    return [...m.values()].sort((a, b) => b.tinggi - a.tinggi || b.sedang - a.sedang || b.rp - a.rp);
  }, [rows, sudah]);

  const maxPlg = Math.max(1, ...data.map((d) => d.plg));
  const tampil = semua ? data : data.slice(0, 10);

  return (
    <div>
      <div className="rank-row head">
        <span>#</span>
        <span>{label}</span>
        <span style={{ textAlign: 'right' }}>Tinggi</span>
        <span style={{ textAlign: 'right' }}>Sedang</span>
        <span style={{ textAlign: 'right' }}>Dikunjungi</span>
      </div>
      {tampil.map((d, i) => (
        <div
          key={d.key}
          className={`rank-row ${terpilih === d.key ? 'on' : ''}`}
          onClick={() => onPilih(terpilih === d.key ? '' : d.key)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onPilih(terpilih === d.key ? '' : d.key)}
          title="Klik untuk menyaring peta & daftar"
        >
          <span className={`rank-no ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
          <div style={{ minWidth: 0 }}>
            <div title={d.key} style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.key}</div>
            <div className="rank-bar" title={`Tinggi ${d.tinggi}, Sedang ${d.sedang} dari ${d.plg} pelanggan`}>
              <i style={{ width: `${(d.tinggi / maxPlg) * 100}%`, background: PRIORITAS.tinggi.warna }} />
              <i style={{ width: `${(d.sedang / maxPlg) * 100}%`, background: PRIORITAS.sedang.warna }} />
            </div>
            <div className="muted" style={{ fontSize: 12 }}>
              {formatAngka(d.plg)} plg · {formatRupiahSingkat(d.rp)}
            </div>
          </div>
          <span className="n" style={{ color: PRIORITAS.tinggi.warna }}>{formatAngka(d.tinggi)}</span>
          <span className="n" style={{ color: PRIORITAS.sedang.warna }}>{formatAngka(d.sedang)}</span>
          <div style={{ textAlign: 'right', fontSize: 13 }}>
            <span className="num">
              {formatAngka(d.dikunjungi)} / {formatAngka(d.target)}
            </span>
            <div className="progress" style={{ marginTop: 4, background: 'var(--surface-2)' }}>
              <i style={{ width: `${d.target ? (d.dikunjungi / d.target) * 100 : 0}%` }} />
            </div>
          </div>
        </div>
      ))}
      {data.length > 10 && (
        <div style={{ padding: '12px 22px' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setSemua(!semua)}>
            {semua ? 'Tampilkan 10 teratas' : `Tampilkan semua (${data.length})`}
          </button>
        </div>
      )}
    </div>
  );
}
