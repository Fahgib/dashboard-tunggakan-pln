import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import {
  PctInside, axisProps, axisRp, axisAngka, axisPersen, makeTopLabel, pct, cariLonjakan, OPSI_TAMPILAN, potongSkala, makeTandaPotong
} from '../../components/ui/chartBits.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { BULAN_SINGKAT } from '../../config/settings.js';
import { ringkas } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat } from '../../utils/format.js';

// =====================================================================
//  Tren tunggakan per bulan dalam satu tahun, AMR vs Non AMR.
//  Tampilan "Nilai"  : tinggi batang = Rupiah / pelanggan sebenarnya.
//  Tampilan "100%"   : semua batang setinggi 100%, potongan = porsi
//                      AMR/Non AMR di bulan itu (bagian yang % besar
//                      pasti terlihat besar). Total tetap di atas batang.
//  Bila ada 1 bulan yang jauh lebih besar (mis. ada KCIC), muncul
//  pemberitahuan + tombol pintas ke tampilan 100% / Tanpa KCIC.
// =====================================================================

export default function TrenBulananChart({ rowsByPeriode, tahun }) {
  const { colors } = useTheme();
  const { tanpaKcic, setTanpaKcic } = useData();
  const [metrik, setMetrik] = useState('rp');
  const [tampilan, setTampilan] = useState('nilai');

  const data = useMemo(() => {
    const out = [];
    for (let b = 1; b <= 12; b++) {
      const p = `${tahun}${String(b).padStart(2, '0')}`;
      const rows = rowsByPeriode.get(p);
      if (!rows) continue;
      const s = ringkas(rows);
      const amr = metrik === 'rp' ? s.rpAmr : s.amr;
      const non = metrik === 'rp' ? s.rpNonAmr : s.nonAmr;
      out.push({ label: BULAN_SINGKAT[b - 1], amr, non, total: amr + non, pAmr: pct(amr, amr + non), pNon: pct(non, amr + non) });
    }
    return out;
  }, [rowsByPeriode, tahun, metrik]);

  const lonjakan = useMemo(() => cariLonjakan(data), [data]);
  const persen = tampilan === 'persen';
  // tampilan Nilai: bulan yang melonjak dipotong skalanya supaya bulan lain tetap terbaca
  const { data: dataGrafik, batasY } = useMemo(() => potongSkala(data, ['amr', 'non'], lonjakan), [data, lonjakan]);

  const fmt = metrik === 'rp' ? formatRupiahSingkat : formatAngka;
  const fmtPenuh = metrik === 'rp' ? formatRupiah : formatAngka;
  const TopLabel = makeTopLabel(fmt, null, data);
  const kunci = persen ? { amr: 'pAmr', non: 'pNon' } : { amr: 'v_amr', non: 'v_non' };
  const TandaAmr = makeTandaPotong(dataGrafik, ['amr', 'non'], 'amr');
  const TandaNon = makeTandaPotong(dataGrafik, ['amr', 'non'], 'non');

  return (
    <ChartCard
      title={`Tunggakan per bulan ${tahun}`}
      subtitle={`${metrik === 'rp' ? 'Rupiah tunggakan (RPTAG)' : 'Jumlah pelanggan menunggak'} — AMR vs Non AMR, % dari total bulan itu${
        persen ? ' · tampilan 100% (tinggi potongan = porsi)' : lonjakan ? ` · batang ${lonjakan.label} dipotong (≈), nilai asli di atas batang` : ''
      }`}
      fileName={`tren-tunggakan-${tahun}-${metrik}${persen ? '-100persen' : ''}`}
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
        lonjakan ? (
          persen ? (
            <div className="chart-catatan">
              <span>
                Tampilan 100%: tiap batang = 100% bulan itu, jadi porsi yang besar terlihat besar. Totalnya tetap tertulis di atas batang
                (<b>{lonjakan.label}</b> {fmt(lonjakan.total)}).
              </span>
              <button type="button" className="pill-btn" onClick={() => setTampilan('nilai')}>Lihat nilai</button>
              {!tanpaKcic && (
                <button type="button" className="pill-btn" onClick={() => setTanpaKcic(true)}>Coba Tanpa KCIC</button>
              )}
            </div>
          ) : (
          <div className="chart-catatan">
            <span>
              <b>{lonjakan.label}</b> jauh lebih besar ({fmt(lonjakan.total)}, ±{formatAngka(Math.round(lonjakan.kali))}× bulan biasa). Batangnya <b>dipotong</b> (tanda ≈) supaya
              bulan lain tetap terbaca; nilai aslinya tertulis di atas batang dan perbandingan AMR/Non AMR di dalamnya tetap sesuai persen.
            </span>
            <button type="button" className="pill-btn" onClick={() => setTampilan('persen')}>Lihat 100%</button>
            {!tanpaKcic && (
              <button type="button" className="pill-btn" onClick={() => setTanpaKcic(true)}>Coba Tanpa KCIC</button>
            )}
          </div>
          )
        ) : null
      }
      table={
        <table className="dt">
          <thead>
            <tr><th>Bulan</th><th className="right">AMR</th><th className="right">%</th><th className="right">Non AMR</th><th className="right">%</th><th className="right">Total</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td>{d.label}</td>
                <td className="right num">{fmtPenuh(d.amr)}</td>
                <td className="right num">{formatPersen(d.pAmr)}</td>
                <td className="right num">{fmtPenuh(d.non)}</td>
                <td className="right num">{formatPersen(d.pNon)}</td>
                <td className="right num">{fmtPenuh(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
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
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: 'var(--info-bg)' }}
            content={
              <ChartTooltip
                fmt={(v, p) => {
                  const amr = p.dataKey === kunci.amr;
                  return `${fmtPenuh(amr ? p.payload.amr : p.payload.non)} (${formatPersen(amr ? p.payload.pAmr : p.payload.pNon)})`;
                }}
                extra={(pl) => (
                  <div className="tip-row" style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6 }}>
                    <span>Total</span>
                    <strong>{fmtPenuh(pl[0].payload.total)}</strong>
                  </div>
                )}
              />
            }
          />
          <Legend iconType="square" />
          <Bar dataKey={kunci.amr} name="AMR" stackId="a" fill={colors[0]} stroke="var(--surface)" strokeWidth={1} isAnimationActive={false}>
            <LabelList dataKey="pAmr" content={PctInside} />
            {!persen && <LabelList dataKey="pAmr" content={TandaAmr} />}
          </Bar>
          <Bar dataKey={kunci.non} name="Non AMR" stackId="a" fill={colors[1]} radius={[4, 4, 0, 0]} stroke="var(--surface)" strokeWidth={1} isAnimationActive={false}>
            <LabelList dataKey="pNon" content={PctInside} />
            {!persen && <LabelList dataKey="pNon" content={TandaNon} />}
            <LabelList dataKey="total" content={TopLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
