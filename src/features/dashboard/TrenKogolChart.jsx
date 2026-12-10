import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import {
  PctInside, axisProps, axisRp, axisAngka, axisPersen, makeTopLabel, pct, cariLonjakan, OPSI_TAMPILAN, potongSkala, makeTandaPotong
} from '../../components/ui/chartBits.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { BULAN_SINGKAT, KOGOL_LABEL } from '../../config/settings.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat } from '../../utils/format.js';

// =====================================================================
//  TUNGGAKAN PER BULAN PER KOGOL
//  Sama seperti grafik "Tunggakan per bulan", tapi dipecah per KOGOL
//  (0 Umum, 1 TNI/POLRI, 2 Instansi Vertikal, 3 Pemda).
//  Pegawai bisa memilih KOGOL mana saja yang ditampilkan, mis. 1 dan 2.
//  % di dalam batang = bagian dari total KOGOL terpilih di bulan itu.
//  Tampilan "100%": semua batang setinggi 100% sehingga tinggi potongan
//  = porsinya (KOGOL dengan % besar pasti terlihat besar). Otomatis
//  dipakai bila ada bulan yang jauh lebih besar dari bulan lain.
// =====================================================================

const SIMPAN = 'pln_kogol_terpilih';
const namaKogol = (k) => `KOGOL ${k} · ${KOGOL_LABEL[k] ?? 'Lainnya'}`;

export default function TrenKogolChart({ rowsByPeriode, tahun }) {
  const { colors } = useTheme();
  const [metrik, setMetrik] = useState('rp');
  const [tampilan, setTampilan] = useState('nilai');

  // semua KOGOL yang muncul di tahun ini (urut 0,1,2,3,…)
  const daftarKogol = useMemo(() => {
    const set = new Set([0, 1, 2, 3]);
    for (let b = 1; b <= 12; b++) {
      const rows = rowsByPeriode.get(`${tahun}${String(b).padStart(2, '0')}`);
      if (rows) for (const r of rows) set.add(r.kogol ?? 0);
    }
    return [...set].sort((a, b) => a - b);
  }, [rowsByPeriode, tahun]);

  const [pilih, setPilih] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(SIMPAN));
      if (Array.isArray(v) && v.length) return v;
    } catch {
      /* abaikan */
    }
    return [0, 1, 2, 3];
  });
  useEffect(() => {
    try {
      localStorage.setItem(SIMPAN, JSON.stringify(pilih));
    } catch {
      /* abaikan */
    }
  }, [pilih]);

  const terpilih = daftarKogol.filter((k) => pilih.includes(k));
  // warna mengikuti KOGOL-nya (bukan urutan tampil) supaya tidak berubah saat filter diganti
  const warna = (k) => colors[daftarKogol.indexOf(k) % colors.length];

  const toggle = (k) => setPilih((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  const data = useMemo(() => {
    const out = [];
    for (let b = 1; b <= 12; b++) {
      const rows = rowsByPeriode.get(`${tahun}${String(b).padStart(2, '0')}`);
      if (!rows) continue;
      const d = { label: BULAN_SINGKAT[b - 1], total: 0, semua: 0 };
      for (const k of daftarKogol) d[`k${k}`] = 0;
      for (const r of rows) {
        const v = metrik === 'rp' ? r.rptag : 1;
        const k = r.kogol ?? 0;
        d[`k${k}`] += v;
        d.semua += v;
      }
      for (const k of terpilih) d.total += d[`k${k}`];
      for (const k of terpilih) d[`p${k}`] = pct(d[`k${k}`], d.total);
      // nilai untuk tampilan 100% (tanpa pembulatan supaya tumpukan pas 100)
      for (const k of terpilih) d[`q${k}`] = d.total ? (d[`k${k}`] / d.total) * 100 : 0;
      d.pSemua = pct(d.total, d.semua);
      // segmen paling atas yang ada nilainya -> tempat label total
      d.atas = [...terpilih].reverse().find((k) => d[`k${k}`] > 0);
      out.push(d);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsByPeriode, tahun, metrik, terpilih.join(',')]);

  const lonjakan = useMemo(() => cariLonjakan(data), [data]);
  const persen = tampilan === 'persen';
  const kunciK = terpilih.map((k) => `k${k}`);
  // tampilan Nilai: bulan yang melonjak dipotong skalanya (faktor sama untuk semua KOGOL di batang itu)
  const { data: dataGrafik, batasY } = useMemo(
    () => potongSkala(data, kunciK, lonjakan),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, lonjakan, kunciK.join(',')]
  );
  const fmt = metrik === 'rp' ? formatRupiahSingkat : formatAngka;
  const fmtPenuh = metrik === 'rp' ? formatRupiah : formatAngka;
  const TopLabel = makeTopLabel(fmt, null, data);
  // label total hanya digambar di segmen teratas yang tidak nol (kalau KOGOL teratas kosong di bulan itu)
  const topLabelUntuk = (k) =>
    function TopLabelKogol(props) {
      return data[props.index]?.atas === k ? <TopLabel {...props} value={data[props.index].total} /> : null;
    };
  const teksPilih = terpilih.length === daftarKogol.length ? 'semua KOGOL' : `KOGOL ${terpilih.join(' + ')}`;

  return (
    <ChartCard
      title={`Tunggakan per bulan per KOGOL ${tahun}`}
      subtitle={`${metrik === 'rp' ? 'Rupiah tunggakan (RPTAG)' : 'Jumlah pelanggan menunggak'} — ${teksPilih}, % dari total KOGOL terpilih di bulan itu${
        persen ? ' · tampilan 100% (tinggi potongan = porsi)' : lonjakan ? ` · batang ${lonjakan.label} dipotong (≈), nilai asli di atas batang` : ''
      }`}
      fileName={`tren-kogol-${tahun}-${metrik}-${terpilih.join('')}${persen ? '-100persen' : ''}`}
      height="tall"
      actions={
        <>
          <Segmented value={tampilan} onChange={setTampilan} options={OPSI_TAMPILAN} />
          <Segmented
            value={metrik}
            onChange={setMetrik}
            options={[
              { value: 'rp', label: 'Rupiah' },
              { value: 'plg', label: 'Pelanggan' }
            ]}
          />
        </>
      }
      toolbar={
        <>
          <span className="lbl-kecil">Pilih KOGOL:</span>
          <div className="status-chips" role="group" aria-label="Pilih KOGOL">
            {daftarKogol.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={pilih.includes(k)}
                className={`status-chip ${pilih.includes(k) ? 'on' : ''}`}
                style={{ '--c': warna(k) }}
                onClick={() => toggle(k)}
                title={pilih.includes(k) ? 'Klik untuk menyembunyikan' : 'Klik untuk menampilkan'}
              >
                <i />
                {k} · {KOGOL_LABEL[k] ?? 'Lainnya'}
              </button>
            ))}
          </div>
          <span className="sep" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPilih(daftarKogol)}>
            Semua
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPilih(daftarKogol.filter((k) => k !== 0))}>
            Instansi saja (1–3)
          </button>
          {lonjakan && (
            <div className="chart-catatan">
              <span>
                <b>{lonjakan.label}</b> jauh lebih besar dari bulan lain ({fmt(lonjakan.total)}).{' '}
                {persen
                  ? 'Tampilan 100%: tinggi potongan = porsi tiap KOGOL; totalnya tetap tertulis di atas batang.'
                  : 'Batangnya dipotong (tanda ≈) supaya bulan lain tetap terbaca; nilai asli tertulis di atas batang dan porsi KOGOL di dalamnya tetap sesuai persen.'}
              </span>
              <button type="button" className="pill-btn" onClick={() => setTampilan(persen ? 'nilai' : 'persen')}>
                {persen ? 'Lihat nilai' : 'Lihat 100%'}
              </button>
            </div>
          )}
        </>
      }
      table={
        <table className="dt">
          <thead>
            <tr>
              <th>Bulan</th>
              {terpilih.map((k) => (
                <th key={k} className="right" colSpan={2}>
                  {namaKogol(k)}
                </th>
              ))}
              <th className="right">Total terpilih</th>
              <th className="right">% dari semua</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td>{d.label}</td>
                {terpilih.map((k) => [
                  <td key={`v${k}`} className="right num">{fmtPenuh(d[`k${k}`])}</td>,
                  <td key={`p${k}`} className="right num muted">{formatPersen(d[`p${k}`])}</td>
                ])}
                <td className="right num"><b>{fmtPenuh(d.total)}</b></td>
                <td className="right num">{formatPersen(d.pSemua)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      {terpilih.length === 0 ? (
        <EmptyState title="Belum ada KOGOL yang dipilih" text="Klik salah satu KOGOL di atas untuk menampilkan grafiknya." />
      ) : (
        <ResponsiveContainer>
          <BarChart data={dataGrafik} margin={{ top: 26, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis
              {...axisProps}
              tickFormatter={persen ? axisPersen : metrik === 'rp' ? axisRp : axisAngka}
              width={56}
              domain={persen ? [0, 100] : batasY ? [0, batasY] : [0, (max) => max * 1.1]}
              ticks={persen ? [0, 25, 50, 75, 100] : undefined}
            />
            <Tooltip
              cursor={{ fill: 'var(--info-bg)' }}
              content={
                <ChartTooltip
                  fmt={(v, p) => {
                    const k = String(p.dataKey).replace(/\D/g, '');
                    return `${fmtPenuh(p.payload[`k${k}`])} (${formatPersen(p.payload[`p${k}`] ?? 0)})`;
                  }}
                  extra={(pl) => (
                    <div className="tip-row" style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6 }}>
                      <span>Total terpilih</span>
                      <strong>
                        {fmtPenuh(pl[0].payload.total)} ({formatPersen(pl[0].payload.pSemua)} dari semua)
                      </strong>
                    </div>
                  )}
                />
              }
            />
            <Legend iconType="square" itemSorter={(it) => daftarKogol.indexOf(+String(it.dataKey).replace(/\D/g, ''))} />
            {terpilih.map((k, i) => {
              const atas = i === terpilih.length - 1;
              return (
                <Bar
                  key={k}
                  dataKey={persen ? `q${k}` : `v_k${k}`}
                  name={namaKogol(k)}
                  stackId="a"
                  fill={warna(k)}
                  stroke="var(--surface)"
                  strokeWidth={1}
                  radius={atas ? [4, 4, 0, 0] : 0}
                  isAnimationActive={false}
                >
                  <LabelList dataKey={`p${k}`} content={PctInside} />
                  {!persen && <LabelList dataKey={`p${k}`} content={makeTandaPotong(dataGrafik, kunciK, `k${k}`)} />}
                  <LabelList dataKey="total" content={topLabelUntuk(k)} />
                </Bar>
              );
            })}
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
