import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Gem, Banknote, PieChart, Users } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import ChartCard from '../../components/ui/ChartCard.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import RekapBarChart from '../../components/ui/RekapBarChart.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { axisProps, pct } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { pareto, rekapPer } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  PELANGGAN RUPIAH BESAR
//  Pelanggan dengan nilai tunggakan >= batas (default Rp 10 juta).
//  Dilengkapi kurva Pareto: sedikit pelanggan = sebagian besar Rupiah.
// =====================================================================

const PILIHAN_BATAS = [1e6, 5e6, 10e6, 25e6, 50e6, 100e6, 500e6];

export default function RupiahBesarPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { aktif, periodeAktif, settings, setSettings, bukaPelanggan } = useData();
  const { colors } = useTheme();
  const batas = settings.rpBesarMin;

  const totalRp = aktif.reduce((a, r) => a + r.rptag, 0);
  const besar = useMemo(() => aktif.filter((r) => r.rptag >= batas).sort((a, b) => b.rptag - a.rptag), [aktif, batas]);
  const rpBesar = besar.reduce((a, r) => a + r.rptag, 0);
  const par = useMemo(() => pareto(aktif), [aktif]);

  const rekapTarif = useMemo(
    () => rekapPer(besar, (r) => r.tarif).map((r) => ({ ...r, nilai: r.rptag, p: pct(r.rptag, rpBesar) })),
    [besar, rpBesar]
  );

  const rows = useMemo(() => besar.map((r, i) => ({ ...r, rank: i + 1, porsi: pct(r.rptag, totalRp) })), [besar, totalRp]);

  const columns = [
    { key: 'rank', label: '#', align: 'center' },
    K.idpel,
    K.pelanggan,
    K.alamat,
    K.tarifDaya,
    K.kogol,
    K.lembar,
    K.beruntun,
    K.rptag,
    { key: 'porsi', label: '% total', align: 'right', value: (r) => +r.porsi.toFixed(2), render: (r) => formatPersen(r.porsi, 2) },
    K.tindakan
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Pelanggan Rupiah Besar"
        desc="Pelanggan dengan nilai tunggakan terbesar. Menagih sedikit pelanggan ini menurunkan saldo tunggakan paling banyak."
        actions={
          <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>Batas minimal</span>
            <select className="select" value={batas} onChange={(e) => setSettings({ rpBesarMin: +e.target.value })}>
              {[...new Set([...PILIHAN_BATAS, batas])]
                .sort((a, b) => a - b)
                .map((v) => (
                  <option key={v} value={v}>
                    ≥ {formatRupiahSingkat(v)}
                  </option>
                ))}
            </select>
          </label>
        }
      />

      <div className="grid-kpi stagger">
        <KpiCard icon={Gem} tone="danger" label="Pelanggan Rupiah besar" value={formatAngka(besar.length)} sub={`${formatPersen(pct(besar.length, aktif.length))} dari penunggak`} />
        <KpiCard icon={Banknote} label="Rupiah mereka" value={formatRupiahSingkat(rpBesar)} sub={`${formatPersen(pct(rpBesar, totalRp))} dari total tunggakan`} />
        <KpiCard icon={PieChart} tone="warning" label="Penyumbang 80% Rupiah" value={formatAngka(par.pelanggan80)} sub={`hanya ${formatPersen(par.persen80)} pelanggan`} />
        <KpiCard icon={Users} tone="violet" label="Rata-rata per pelanggan" value={formatRupiahSingkat(rpBesar / (besar.length || 1))} sub={`Terbesar ${formatRupiahSingkat(besar[0]?.rptag || 0)}`} />
      </div>

      <div className="grid grid-2-even">
        <ChartCard
          title="Konsentrasi Rupiah (Pareto)"
          subtitle={`${formatPersen(par.persen80)} pelanggan teratas = 80% Rupiah tunggakan`}
          fileName={`pareto-${periodeAktif}`}
        >
          <ResponsiveContainer>
            <AreaChart data={par.titik} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
              <defs>
                <linearGradient id="gpar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={colors[0]} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={colors[0]} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="persenPelanggan" type="number" domain={[0, 100]} {...axisProps} tickFormatter={(v) => `${v}%`} label={{ value: '% pelanggan (urut Rp terbesar)', position: 'insideBottom', offset: -4, fontSize: 11 }} />
              <YAxis domain={[0, 100]} {...axisProps} tickFormatter={(v) => `${v}%`} width={44} />
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="tip">
                      <b>{formatPersen(payload[0].payload.persenPelanggan)} pelanggan teratas</b>
                      menyumbang {formatPersen(payload[0].payload.persenRp)} Rupiah
                    </div>
                  ) : null
                }
              />
              <ReferenceLine y={80} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: '80% Rupiah', position: 'insideTopLeft', fontSize: 11, fill: 'var(--danger)' }} />
              <ReferenceLine x={par.persen80} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: `${par.persen80.toFixed(1)}% plg`, position: 'insideBottomRight', fontSize: 11, fill: 'var(--danger)' }} />
              <Area dataKey="persenRp" name="% Rupiah kumulatif" stroke={colors[0]} strokeWidth={2} fill="url(#gpar)" type="monotone" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <RekapBarChart
          title="Rupiah besar per tarif"
          subtitle="Rupiah · % dari kelompok Rupiah besar"
          data={rekapTarif}
          fileName={`rupiah-besar-per-tarif-${periodeAktif}`}
          yWidth={56}
          colorIndex={3}
        />
      </div>

      <Card title={`Daftar pelanggan tunggakan ≥ ${formatRupiah(batas)}`} subtitle="Diurutkan dari Rupiah terbesar. Klik baris untuk riwayat." flush>
        <DataTable
          columns={columns}
          rows={rows}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          exportName={`Rupiah_Besar_${periodeAktif}`}
          printTitle={`Pelanggan Tunggakan Rupiah Besar — ${labelPeriode(periodeAktif)}`}
          printSubtitle={`Batas ≥ ${formatRupiah(batas)}`}
        />
      </Card>
    </div>
  );
}
