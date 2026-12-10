import { useMemo } from 'react';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import { axisProps, makeEndLabel, pct } from '../../components/ui/chartBits.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { rekapPer } from '../../utils/analytics.js';
import { TARIF_LABEL } from '../../config/settings.js';
import { formatAngka, formatRupiah, formatRupiahSingkat } from '../../utils/format.js';

/** Rupiah tunggakan per golongan tarif (8 terbesar + lainnya), dengan % porsi. */
export default function KomposisiTarifChart({ rows }) {
  const { colors } = useTheme();
  const data = useMemo(() => {
    const rek = rekapPer(rows, (r) => r.tarif);
    const total = rek.reduce((a, r) => a + r.rptag, 0);
    const top = rek.slice(0, 8);
    const sisa = rek.slice(8);
    if (sisa.length) {
      top.push({ key: 'Lainnya', rptag: sisa.reduce((a, r) => a + r.rptag, 0), pelanggan: sisa.reduce((a, r) => a + r.pelanggan, 0) });
    }
    return top.map((r) => ({ ...r, p: pct(r.rptag, total) }));
  }, [rows]);

  const EndLabel = makeEndLabel(formatRupiahSingkat, 'p', data);

  return (
    <ChartCard
      title="Tunggakan per golongan tarif"
      subtitle="Rupiah tunggakan · % porsi dari total"
      fileName="tunggakan-per-tarif"
      table={
        <table className="dt">
          <thead><tr><th>Tarif</th><th>Keterangan</th><th className="right">Pelanggan</th><th className="right">Rupiah</th><th className="right">%</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}><td>{d.key}</td><td>{TARIF_LABEL[d.key] || '-'}</td><td className="right">{formatAngka(d.pelanggan)}</td><td className="right">{formatRupiah(d.rptag)}</td><td className="right">{d.p.toFixed(1)}%</td></tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 130, left: 0, bottom: 4 }} barCategoryGap="22%">
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="key" {...axisProps} width={64} />
          <Tooltip
            cursor={{ fill: 'var(--info-bg)' }}
            content={
              <ChartTooltip
                labelFmt={(l) => `${l} · ${TARIF_LABEL[l] || ''}`}
                fmt={(v, p) => `${formatRupiah(v)} (${p.payload.p.toFixed(1)}%) · ${formatAngka(p.payload.pelanggan)} plg`}
              />
            }
          />
          <Bar dataKey="rptag" name="Rupiah" fill={colors[0]} radius={[0, 4, 4, 0]}>
            <LabelList dataKey="rptag" content={EndLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
