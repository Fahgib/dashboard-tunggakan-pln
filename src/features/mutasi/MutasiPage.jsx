import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { UserPlus, UserCheck, TrendingUp, Repeat } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { PctInside, axisProps, pct } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { mutasi } from '../../utils/analytics.js';
import { formatAngka, formatRupiah, formatRupiahSingkat, labelPeriode, labelPeriodeSingkat } from '../../utils/format.js';

// =====================================================================
//  MUTASI BULANAN
//  Bandingkan daftar tunggakan bulan ini dengan bulan sebelumnya:
//  - Baru   : bulan lalu tidak ada, bulan ini menunggak
//  - Keluar : bulan lalu menunggak, bulan ini tidak ada (sudah bayar / diputus)
//  - Naik   : lembar tunggakan bertambah
// =====================================================================

export default function MutasiPage() {
  return (
    <NeedData minPeriode={2} pesan="Mutasi butuh minimal 2 bulan data. Unggah file Excel bulan sebelumnya di Kelola Data.">
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { rowsByPeriode, periodeUrut, periodeAktif, periodeSebelum, bukaPelanggan } = useData();
  const { colors } = useTheme();
  const [tab, setTab] = useState('baru');

  const cur = rowsByPeriode.get(periodeAktif) || [];
  const prev = periodeSebelum ? rowsByPeriode.get(periodeSebelum) || [] : [];
  const m = useMemo(() => mutasi(prev, cur), [prev, cur]);
  const rp = (arr) => arr.reduce((a, r) => a + r.rptag, 0);

  const seri = useMemo(() => {
    const out = [];
    for (let i = 1; i < periodeUrut.length; i++) {
      const mm = mutasi(rowsByPeriode.get(periodeUrut[i - 1]), rowsByPeriode.get(periodeUrut[i]));
      const lanjut = mm.tetap.length + mm.naik.length;
      const total = lanjut + mm.baru.length;
      out.push({
        label: labelPeriodeSingkat(periodeUrut[i]),
        lanjut,
        baru: mm.baru.length,
        keluar: mm.keluar.length,
        pLanjut: pct(lanjut, total),
        pBaru: pct(mm.baru.length, total)
      });
    }
    return out.slice(-12);
  }, [rowsByPeriode, periodeUrut]);

  const isiTab = { baru: m.baru, keluar: m.keluar, naik: m.naik }[tab];

  const columns = [
    K.no,
    K.idpel,
    K.pelanggan,
    K.alamat,
    K.tarifDaya,
    K.rbm,
    tab === 'naik'
      ? { key: 'lembar', label: 'Lembar', align: 'center', value: (r) => r.lembar, render: (r) => `${r.lembarLalu} → ${r.lembar}` }
      : K.lembar,
    tab === 'naik'
      ? { key: 'rptag', label: 'Rp Tunggakan', align: 'right', render: (r) => `${formatRupiahSingkat(r.rpLalu)} → ${formatRupiah(r.rptag)}` }
      : K.rptag
  ];

  if (!periodeSebelum) {
    return (
      <Card>
        <p style={{ margin: 0 }}>
          {labelPeriode(periodeAktif)} adalah bulan paling awal. Pilih bulan lain di bagian atas untuk melihat mutasi.
        </p>
      </Card>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow={`${labelPeriode(periodeSebelum)} → ${labelPeriode(periodeAktif)}`}
        title="Mutasi Tunggakan Bulanan"
        desc="Siapa yang baru menunggak, siapa yang sudah keluar dari daftar (bayar), dan siapa yang lembarnya bertambah."
      />
      <div className="grid-kpi stagger">
        <KpiCard icon={UserPlus} tone="danger" label="Baru menunggak" value={formatAngka(m.baru.length)} sub={formatRupiah(rp(m.baru))} onClick={() => setTab('baru')} />
        <KpiCard icon={UserCheck} tone="good" label="Keluar dari daftar" value={formatAngka(m.keluar.length)} sub={`${formatRupiah(rp(m.keluar))} (bulan lalu)`} onClick={() => setTab('keluar')} />
        <KpiCard icon={TrendingUp} tone="warning" label="Lembar bertambah" value={formatAngka(m.naik.length)} sub={formatRupiah(rp(m.naik))} onClick={() => setTab('naik')} />
        <KpiCard icon={Repeat} label="Tetap" value={formatAngka(m.tetap.length)} sub="Lembar sama / berkurang" />
      </div>

      <ChartCard
        title="Komposisi penunggak per bulan"
        subtitle="Lanjutan dari bulan lalu vs baru menunggak · % dari penunggak bulan itu"
        fileName="mutasi-bulanan"
        height="tall"
        table={
          <table className="dt">
            <thead><tr><th>Bulan</th><th className="right">Lanjutan</th><th className="right">%</th><th className="right">Baru</th><th className="right">%</th><th className="right">Keluar</th></tr></thead>
            <tbody>
              {seri.map((d) => (
                <tr key={d.label}><td>{d.label}</td><td className="right">{formatAngka(d.lanjut)}</td><td className="right">{d.pLanjut.toFixed(1)}%</td><td className="right">{formatAngka(d.baru)}</td><td className="right">{d.pBaru.toFixed(1)}%</td><td className="right">{formatAngka(d.keluar)}</td></tr>
              ))}
            </tbody>
          </table>
        }
      >
        <ResponsiveContainer>
          <BarChart data={seri} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} width={44} />
            <Tooltip
              cursor={{ fill: 'var(--info-bg)' }}
              content={
                <ChartTooltip
                  fmt={(v, p) => `${formatAngka(v)}${p.dataKey === 'lanjut' ? ` (${p.payload.pLanjut.toFixed(1)}%)` : p.dataKey === 'baru' ? ` (${p.payload.pBaru.toFixed(1)}%)` : ''}`}
                />
              }
            />
            <Legend iconType="square" />
            <Bar dataKey="lanjut" name="Lanjutan" stackId="a" fill={colors[0]} stroke="var(--surface)" strokeWidth={2}>
              <LabelList dataKey="pLanjut" content={PctInside} />
            </Bar>
            <Bar dataKey="baru" name="Baru menunggak" stackId="a" fill={colors[1]} radius={[4, 4, 0, 0]} stroke="var(--surface)" strokeWidth={2}>
              <LabelList dataKey="pBaru" content={PctInside} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <Card title="Rincian mutasi" flush>
        <DataTable
          columns={columns}
          rows={isiTab}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          defaultSort={{ key: 'rptag', dir: 'desc' }}
          exportName={`Mutasi_${tab}_${periodeAktif}`}
          printTitle={`Mutasi tunggakan (${tab}) — ${labelPeriode(periodeAktif)}`}
          toolbar={
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'baru', label: 'Baru', count: m.baru.length },
                { value: 'keluar', label: 'Keluar', count: m.keluar.length },
                { value: 'naik', label: 'Lembar naik', count: m.naik.length }
              ]}
            />
          }
        />
      </Card>
    </div>
  );
}
