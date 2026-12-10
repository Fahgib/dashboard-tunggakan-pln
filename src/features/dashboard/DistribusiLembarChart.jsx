import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import { axisProps, makeTopLabel, pct } from '../../components/ui/chartBits.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { distribusiLembar } from '../../utils/analytics.js';
import { formatAngka, formatRupiah } from '../../utils/format.js';

/** Sebaran pelanggan berdasarkan jumlah lembar tunggakan. */
export default function DistribusiLembarChart({ rows }) {
  const { colors } = useTheme();
  const data = useMemo(() => {
    const d = distribusiLembar(rows);
    const total = rows.length;
    const totalRp = rows.reduce((a, r) => a + r.rptag, 0);
    return d.map((x) => ({ ...x, p: pct(x.pelanggan, total), pRp: pct(x.rptag, totalRp) }));
  }, [rows]);
  const TopLabel = makeTopLabel(formatAngka, 'p', data);

  return (
    <ChartCard
      title="Sebaran jumlah lembar"
      subtitle="Pelanggan per jumlah lembar tunggakan · % dari total pelanggan"
      fileName="sebaran-lembar"
      table={
        <table className="dt">
          <thead><tr><th>Lembar</th><th className="right">Pelanggan</th><th className="right">%</th><th className="right">Rupiah</th><th className="right">% Rp</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}><td>{d.key}</td><td className="right">{formatAngka(d.pelanggan)}</td><td className="right">{d.p.toFixed(1)}%</td><td className="right">{formatRupiah(d.rptag)}</td><td className="right">{d.pRp.toFixed(1)}%</td></tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 26, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} />
          <XAxis dataKey="key" {...axisProps} interval={0} />
          <YAxis {...axisProps} width={44} domain={[0, (max) => Math.ceil(max * 1.12)]} />
          <Tooltip
            cursor={{ fill: 'var(--info-bg)' }}
            content={<ChartTooltip fmt={(v, p) => `${formatAngka(v)} plg (${p.payload.p.toFixed(1)}%) · ${formatRupiah(p.payload.rptag)}`} />}
          />
          <Bar dataKey="pelanggan" name="Pelanggan" fill={colors[2]} radius={[4, 4, 0, 0]}>
            <LabelList dataKey="pelanggan" content={TopLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
