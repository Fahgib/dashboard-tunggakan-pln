import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartCard from './ChartCard.jsx';
import ChartTooltip from './ChartTooltip.jsx';
import { axisProps, makeEndLabel } from './chartBits.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { formatAngka, formatRupiah, formatRupiahSingkat } from '../../utils/format.js';

/**
 * Grafik batang horizontal serbaguna untuk rekap (per RBM, gardu, satker, ...).
 * data: [{key, nilai, p (persen), pelanggan?, rptag?}]
 * jenis: 'rp' | 'angka'
 */
export default function RekapBarChart({ title, subtitle, data, jenis = 'rp', fileName, colorIndex = 0, yWidth = 110, onPilih }) {
  const { colors } = useTheme();
  const fmt = jenis === 'rp' ? formatRupiahSingkat : formatAngka;
  const EndLabel = makeEndLabel(fmt, 'p', data);
  const h = Math.max(240, data.length * 34 + 30);
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      fileName={fileName}
      height={h}
      table={
        <table className="dt">
          <thead><tr><th>Nama</th><th className="right">Pelanggan</th><th className="right">Rupiah</th><th className="right">%</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}><td>{d.key}</td><td className="right">{formatAngka(d.pelanggan)}</td><td className="right">{formatRupiah(d.rptag)}</td><td className="right">{(+d.p).toFixed(1)}%</td></tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 120, left: 0, bottom: 4 }} barCategoryGap="22%">
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="key" {...axisProps} width={yWidth} interval={0} tickFormatter={(v) => (String(v).length > 18 ? `${String(v).slice(0, 17)}…` : v)} />
            <Tooltip
              cursor={{ fill: 'var(--info-bg)' }}
              content={<ChartTooltip fmt={(v, p) => `${jenis === 'rp' ? formatRupiah(v) : formatAngka(v)} (${(+p.payload.p).toFixed(1)}%) · ${formatAngka(p.payload.pelanggan)} plg`} />}
            />
            <Bar
              dataKey="nilai"
              name={jenis === 'rp' ? 'Rupiah' : 'Pelanggan'}
              fill={colors[colorIndex]}
              radius={[0, 4, 4, 0]}
              onClick={(d) => onPilih?.(d.key)}
              style={{ cursor: onPilih ? 'pointer' : 'default' }}
            >
              <LabelList dataKey="nilai" content={EndLabel} />
            </Bar>
          </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
