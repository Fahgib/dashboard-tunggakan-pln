import { useMemo } from 'react';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import { axisProps, makeEndLabel, pct } from '../../components/ui/chartBits.jsx';
import { TINDAKAN } from '../../utils/analytics.js';
import { formatAngka, formatRupiah } from '../../utils/format.js';

const WARNA = {
  shunt: '#c8312b',
  br: '#8f1d18',
  ps: '#d9822b',
  yarling: '#1d5bd8',
  peringatan: '#6b7385',
  instansi: '#8e59d6'
};

/** Pembagian pelanggan per rekomendasi tindakan (jumlah & %). */
export default function KomposisiTindakanChart({ rows, onPilih }) {
  const data = useMemo(() => {
    const total = rows.length;
    return Object.values(TINDAKAN)
      .map((t) => {
        const isi = rows.filter((r) => r.tindakan.kode === t.kode);
        return { kode: t.kode, label: t.label, n: isi.length, rp: isi.reduce((a, r) => a + r.rptag, 0), p: pct(isi.length, total) };
      })
      .filter((d) => d.n > 0)
      .sort((a, b) => b.n - a.n);
  }, [rows]);

  const EndLabel = makeEndLabel(formatAngka, 'p', data);

  return (
    <ChartCard
      title="Rekomendasi tindakan"
      subtitle="Jumlah pelanggan per jenis tindakan · % dari seluruh penunggak"
      fileName="komposisi-tindakan"
      table={
        <table className="dt">
          <thead><tr><th>Tindakan</th><th className="right">Pelanggan</th><th className="right">%</th><th className="right">Rupiah</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.kode}><td>{d.label}</td><td className="right">{formatAngka(d.n)}</td><td className="right">{d.p.toFixed(1)}%</td><td className="right">{formatRupiah(d.rp)}</td></tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 96, left: 8, bottom: 4 }} barCategoryGap="24%">
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" {...axisProps} width={118} />
          <Tooltip
            cursor={{ fill: 'var(--info-bg)' }}
            content={<ChartTooltip fmt={(v, p) => `${formatAngka(v)} plg · ${p.payload.p.toFixed(1)}% · ${formatRupiah(p.payload.rp)}`} />}
          />
          <Bar dataKey="n" name="Pelanggan" radius={[0, 4, 4, 0]} onClick={(d) => onPilih?.(d.kode)} style={{ cursor: onPilih ? 'pointer' : 'default' }}>
            {data.map((d) => (
              <Cell key={d.kode} fill={WARNA[d.kode]} />
            ))}
            <LabelList dataKey="n" content={EndLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
