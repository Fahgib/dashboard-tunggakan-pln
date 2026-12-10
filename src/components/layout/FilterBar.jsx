import { useState } from 'react';
import { Filter, RotateCcw, X, ChevronDown, ChevronUp, TrainFront } from 'lucide-react';
import { useData } from '../../context/DataContext.jsx';
import Segmented from '../ui/Segmented.jsx';
import MultiPilih from '../ui/MultiPilih.jsx';
import { KOGOL_LABEL, TARIF_LABEL, KCIC_IDPEL } from '../../config/settings.js';
import { KATEGORI_DAYA, potonganFilter, hapusBagian } from '../../utils/filter.js';
import { formatAngka, formatRupiahSingkat } from '../../utils/format.js';

// =====================================================================
//  FILTER GLOBAL di bagian atas setiap halaman.
//  Pilihan berlaku untuk SEMUA menu (dashboard, TO, yarling, kronis,
//  saldo, dll.) sampai di-reset. Panel bisa dibuka-tutup.
// =====================================================================

const PRESET_RP = [
  { label: '< 1 jt', min: '', max: 999999 },
  { label: '1–5 jt', min: 1000000, max: 5000000 },
  { label: '5–10 jt', min: 5000000, max: 10000000 },
  { label: '≥ 10 jt', min: 10000000, max: '' },
  { label: '≥ 100 jt', min: 100000000, max: '' }
];
const PRESET_LEMBAR = [
  { label: '1 lbr', min: 1, max: 1 },
  { label: '2 lbr', min: 2, max: 2 },
  { label: '≥ 2 lbr', min: 2, max: '' },
  { label: '≥ 3 lbr', min: 3, max: '' },
  { label: '≥ 6 lbr', min: 6, max: '' }
];

const keJuta = (v) => (v === '' || v === null || v === undefined ? '' : +(v / 1e6).toFixed(3));
const dariJuta = (v) => (v === '' ? '' : Math.round(+v * 1e6));

export default function FilterBar() {
  const { filter, setFilter, resetFilter, jumlahFilter, opsiFilter, aktif, jumlahSemua, tanpaKcic, setTanpaKcic, infoKcic, periodeAktif } = useData();
  const kcicBulanIni = infoKcic.get(periodeAktif);
  const [buka, setBuka] = useState(false);
  const potongan = potonganFilter(filter);

  const presetAktif = (p, minKey, maxKey) => String(filter[minKey]) === String(p.min) && String(filter[maxKey]) === String(p.max);

  return (
    <div className={`filterbar ${jumlahFilter || tanpaKcic ? 'aktif' : ''}`}>
      <div className="filterbar-row">
        <button type="button" className={`btn btn-sm ${buka ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setBuka(!buka)} aria-expanded={buka}>
          <Filter size={15} /> Filter data
          {jumlahFilter > 0 && <span className="filter-count">{jumlahFilter}</span>}
          {buka ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={tanpaKcic}
          className={`kcic-switch ${tanpaKcic ? 'on' : ''}`}
          onClick={() => setTanpaKcic(!tanpaKcic)}
          title={`Bila aktif, ${KCIC_IDPEL.length} IDPEL KCIC tidak dihitung di semua menu, grafik, tabel & Excel:\n${KCIC_IDPEL.map((x) => `${x.idpel} · ${x.nama}`).join('\n')}${
            kcicBulanIni?.jumlah ? `\n\nBulan ini: ${kcicBulanIni.jumlah} pelanggan KCIC, ${formatRupiahSingkat(kcicBulanIni.rp)}` : '\n\nBulan ini tidak ada pelanggan KCIC di data.'
          }`}
        >
          <TrainFront size={15} />
          Tanpa KCIC
          <span className="kcic-knob" aria-hidden="true"><i /></span>
        </button>
        {potongan.length ? (
          <div className="filter-chips">
            {potongan.map((p) => (
              <span key={p.key} className="filter-chip">
                {p.teks}
                <button type="button" aria-label={`Hapus filter ${p.teks}`} onClick={() => setFilter((f) => hapusBagian(f, p.key))}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <span className="muted" style={{ fontSize: 13 }}>Semua data ditampilkan. Pilah per AMR, KOGOL, tarif, daya, wilayah, RBM, gardu, Rupiah, atau lembar.</span>
        )}
        <span style={{ marginLeft: 'auto', fontSize: 13 }} className="muted">
          {jumlahFilter > 0 ? (
            <>
              <b style={{ color: 'var(--text)' }}>{formatAngka(aktif.length)}</b> dari {formatAngka(jumlahSemua)} pelanggan bulan ini
            </>
          ) : null}
        </span>
        {jumlahFilter > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilter}>
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>

      {buka && (
        <div className="filterbar-panel">
          <div className="filter-grup">
            <span className="multi-lbl">Jenis meter</span>
            <Segmented
              value={filter.jenis}
              onChange={(v) => setFilter({ jenis: v })}
              options={[
                { value: 'semua', label: 'Semua' },
                { value: 'amr', label: 'AMR' },
                { value: 'nonamr', label: 'Non AMR' }
              ]}
            />
          </div>
          <MultiPilih
            label="KOGOL"
            options={opsiFilter.kogol.map((k) => ({ value: k, label: `${k} · ${KOGOL_LABEL[k] ?? 'Lainnya'}` }))}
            value={filter.kogol}
            onChange={(v) => setFilter({ kogol: v })}
          />
          <MultiPilih
            label="Tarif"
            options={opsiFilter.tarif.map((t) => ({ value: t, label: TARIF_LABEL[t] ? `${t} · ${TARIF_LABEL[t]}` : t }))}
            value={filter.tarif}
            onChange={(v) => setFilter({ tarif: v })}
            lebar={300}
          />
          <MultiPilih label="Daya" options={KATEGORI_DAYA} value={filter.daya} onChange={(v) => setFilter({ daya: v })} />
          <MultiPilih label="Kecamatan / wilayah" options={opsiFilter.wilayah} value={filter.wilayah} onChange={(v) => setFilter({ wilayah: v })} />
          {opsiFilter.kelurahan.length > 0 && (
            <MultiPilih label="Kelurahan" options={opsiFilter.kelurahan} value={filter.kelurahan} onChange={(v) => setFilter({ kelurahan: v })} />
          )}
          <MultiPilih label="RBM" options={opsiFilter.rbm} value={filter.rbm} onChange={(v) => setFilter({ rbm: v })} />
          <MultiPilih label="Gardu" options={opsiFilter.gardu} value={filter.gardu} onChange={(v) => setFilter({ gardu: v })} lebar={300} />

          <div className="filter-grup lebar">
            <span className="multi-lbl">Rupiah tunggakan (juta)</span>
            <div className="filter-rentang">
              <input className="input" type="number" min="0" step="0.1" placeholder="min" value={keJuta(filter.rpMin)} onChange={(e) => setFilter({ rpMin: dariJuta(e.target.value) })} aria-label="Rupiah minimal (juta)" />
              <span className="muted">s.d.</span>
              <input className="input" type="number" min="0" step="0.1" placeholder="maks" value={keJuta(filter.rpMax)} onChange={(e) => setFilter({ rpMax: dariJuta(e.target.value) })} aria-label="Rupiah maksimal (juta)" />
              {PRESET_RP.map((p) => (
                <button key={p.label} type="button" className={`pill-btn ${presetAktif(p, 'rpMin', 'rpMax') ? 'on' : ''}`} onClick={() => setFilter(presetAktif(p, 'rpMin', 'rpMax') ? { rpMin: '', rpMax: '' } : { rpMin: p.min, rpMax: p.max })}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="filter-grup lebar">
            <span className="multi-lbl">Jumlah lembar</span>
            <div className="filter-rentang">
              <input className="input" type="number" min="1" step="1" placeholder="min" value={filter.lembarMin} onChange={(e) => setFilter({ lembarMin: e.target.value === '' ? '' : +e.target.value })} aria-label="Lembar minimal" />
              <span className="muted">s.d.</span>
              <input className="input" type="number" min="1" step="1" placeholder="maks" value={filter.lembarMax} onChange={(e) => setFilter({ lembarMax: e.target.value === '' ? '' : +e.target.value })} aria-label="Lembar maksimal" />
              {PRESET_LEMBAR.map((p) => (
                <button key={p.label} type="button" className={`pill-btn ${presetAktif(p, 'lembarMin', 'lembarMax') ? 'on' : ''}`} onClick={() => setFilter(presetAktif(p, 'lembarMin', 'lembarMax') ? { lembarMin: '', lembarMax: '' } : { lembarMin: p.min, lembarMax: p.max })}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <p className="muted filter-catatan">
            Filter berlaku di semua menu (grafik, tabel, Excel, cetak) sampai di-reset. Skor prioritas tetap dihitung dari seluruh data. Rupiah & lembar dicek per bulan.
          </p>
        </div>
      )}
    </div>
  );
}
