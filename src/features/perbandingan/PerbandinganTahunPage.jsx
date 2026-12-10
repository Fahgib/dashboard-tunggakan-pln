import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarRange, Banknote, Users, Repeat, UploadCloud } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Callout from '../../components/ui/Callout.jsx';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import Delta from '../../components/ui/Delta.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { axisProps, axisRp, axisAngka, makeTopLabel } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { BULAN_SINGKAT, NAMA_BULAN } from '../../config/settings.js';
import { ringkas, rekapPer } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, selisihPersen } from '../../utils/format.js';

// =====================================================================
//  PERBANDINGAN TAHUN (mis. 2025 vs 2026)
//  Unggah Excel tiap bulan dari dua tahun di menu Kelola Data,
//  lalu bandingkan bulan yang sama antar tahun.
// =====================================================================

const METRIK = {
  rp: { label: 'Rupiah', ambil: (s) => s.rptag, fmt: formatRupiah, singkat: formatRupiahSingkat, axis: axisRp },
  plg: { label: 'Pelanggan', ambil: (s) => s.pelanggan, fmt: formatAngka, singkat: formatAngka, axis: axisAngka },
  lbr: { label: 'Lembar', ambil: (s) => s.lembar, fmt: formatAngka, singkat: formatAngka, axis: axisAngka },
  amr: { label: 'Rp AMR', ambil: (s) => s.rpAmr, fmt: formatRupiah, singkat: formatRupiahSingkat, axis: axisRp },
  non: { label: 'Rp Non AMR', ambil: (s) => s.rpNonAmr, fmt: formatRupiah, singkat: formatRupiahSingkat, axis: axisRp }
};

export default function PerbandinganTahunPage({ navigate }) {
  return (
    <NeedData>
      <Isi navigate={navigate} />
    </NeedData>
  );
}

function Isi({ navigate }) {
  const { tahunList, rowsByPeriode } = useData();
  const { colors } = useTheme();
  const [tA, setTA] = useState(tahunList.length > 1 ? tahunList[tahunList.length - 2] : tahunList[0]);
  const [tB, setTB] = useState(tahunList[tahunList.length - 1]);
  const [metrik, setMetrik] = useState('rp');
  const M = METRIK[metrik];

  const ringkasTahun = (th) => {
    const out = {};
    for (let b = 1; b <= 12; b++) {
      const rows = rowsByPeriode.get(`${th}${String(b).padStart(2, '0')}`);
      if (rows) out[b] = { rows, s: ringkas(rows) };
    }
    return out;
  };
  const A = useMemo(() => ringkasTahun(tA), [tA, rowsByPeriode]); // eslint-disable-line react-hooks/exhaustive-deps
  const B = useMemo(() => ringkasTahun(tB), [tB, rowsByPeriode]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(
    () =>
      BULAN_SINGKAT.map((label, i) => {
        const a = A[i + 1] ? M.ambil(A[i + 1].s) : null;
        const b = B[i + 1] ? M.ambil(B[i + 1].s) : null;
        return { label, bulan: NAMA_BULAN[i], a, b, delta: a !== null && b !== null ? selisihPersen(b, a) : null };
      }).filter((d) => d.a !== null || d.b !== null),
    [A, B, M]
  );

  const bulanSama = data.filter((d) => d.a !== null && d.b !== null);
  const sumA = bulanSama.reduce((x, d) => x + d.a, 0);
  const sumB = bulanSama.reduce((x, d) => x + d.b, 0);
  const rataA = bulanSama.length ? sumA / bulanSama.length : 0;
  const rataB = bulanSama.length ? sumB / bulanSama.length : 0;

  // pelanggan unik hanya dari bulan yang ada di kedua tahun, supaya adil
  const bulanSamaNo = useMemo(() => Object.keys(A).filter((b) => B[b]), [A, B]);
  const idpelTahun = (X) => new Set(bulanSamaNo.flatMap((b) => X[b].rows.map((r) => r.idpel)));
  const setA = useMemo(() => idpelTahun(A), [A, bulanSamaNo]); // eslint-disable-line react-hooks/exhaustive-deps
  const setB = useMemo(() => idpelTahun(B), [B, bulanSamaNo]); // eslint-disable-line react-hooks/exhaustive-deps
  const menahun = useMemo(() => [...setB].filter((id) => setA.has(id)).length, [setA, setB]);

  // perbandingan per tarif: rata-rata Rp per bulan
  const perTarif = useMemo(() => {
    const rata = (X) => {
      const bulan = Object.values(X);
      const rek = rekapPer(bulan.flatMap((x) => x.rows), (r) => r.tarif);
      return new Map(rek.map((r) => [r.key, r.rptag / (bulan.length || 1)]));
    };
    const ra = rata(A);
    const rb = rata(B);
    const keys = [...new Set([...ra.keys(), ...rb.keys()])];
    return keys
      .map((k) => ({ key: k, a: ra.get(k) || 0, b: rb.get(k) || 0, delta: selisihPersen(rb.get(k) || 0, ra.get(k) || 0) }))
      .sort((x, y) => y.b + y.a - (x.b + x.a));
  }, [A, B]);

  const satuTahun = tahunList.length < 2;

  // Sumbu X dua baris: nama bulan + % perubahan (merah naik, hijau turun)
  const TickBulan = ({ x, y, payload }) => {
    const d = data.find((z) => z.label === payload.value);
    const naik = d?.delta > 0;
    return (
      <g transform={`translate(${x},${y})`}>
        <text y={12} textAnchor="middle" fontSize={12} className="lbl" style={{ fontWeight: 500 }}>
          {payload.value}
        </text>
        {d && d.delta !== null && (
          <text y={28} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={naik ? '#c8312b' : '#0e8a5f'}>
            {`${naik ? '+' : ''}${d.delta.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
          </text>
        )}
      </g>
    );
  };
  const ValLabel = makeTopLabel(M.singkat, null, data);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Analisis tahunan"
        title="Perbandingan Tahun"
        desc="Bandingkan tunggakan bulan yang sama antar tahun. Unggah Excel tiap bulan untuk kedua tahun di Kelola Data."
        actions={
          <>
            <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Tahun dasar</span>
              <select className="select" value={tA} onChange={(e) => setTA(+e.target.value)}>
                {tahunList.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Dibanding</span>
              <select className="select" value={tB} onChange={(e) => setTB(+e.target.value)}>
                {tahunList.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </>
        }
      />

      {satuTahun && (
        <Callout tone="warning">
          Baru ada data tahun {tahunList[0]}. Unggah file Excel tahun lain (misalnya 2026) di{' '}
          <a href="#/data" onClick={() => navigate('data')}>
            Kelola Data
          </a>{' '}
          supaya perbandingan muncul. Nama sheet seperti <span className="mono">Detail_Data_Tunggakan_202601</span> otomatis dikenali sebagai Januari 2026.
        </Callout>
      )}

      <div className="grid-kpi stagger">
        <KpiCard icon={CalendarRange} label="Bulan yang dibandingkan" value={formatAngka(bulanSama.length)} sub={`${tA}: ${Object.keys(A).length} bln · ${tB}: ${Object.keys(B).length} bln`} />
        <KpiCard
          icon={Banknote}
          tone={rataB > rataA ? 'danger' : 'good'}
          label={`Rata-rata ${M.label.toLowerCase()} / bulan`}
          value={M.singkat(rataB)}
          sub={`${tA}: ${M.singkat(rataA)}`}
          delta={bulanSama.length ? selisihPersen(rataB, rataA) : undefined}
        />
        <KpiCard icon={Users} label={`Pelanggan unik ${tB} (bulan sama)`} value={formatAngka(setB.size)} sub={`${tA}: ${formatAngka(setA.size)}`} delta={setA.size ? selisihPersen(setB.size, setA.size) : undefined} />
        <KpiCard
          icon={Repeat}
          tone="warning"
          label="Menunggak di kedua tahun"
          value={formatAngka(tA === tB ? 0 : menahun)}
          sub={tA === tB ? 'Pilih dua tahun berbeda' : `${formatPersen((menahun / (setB.size || 1)) * 100)} dari penunggak ${tB}`}
        />
      </div>

      <ChartCard
        title={`${M.label} per bulan: ${tA} vs ${tB}`}
        subtitle="Angka di bawah nama bulan = % perubahan dibanding bulan yang sama tahun dasar (merah naik, hijau turun)"
        fileName={`perbandingan-${tA}-${tB}-${metrik}`}
        height="tall"
        actions={<Segmented value={metrik} onChange={setMetrik} options={Object.entries(METRIK).map(([value, m]) => ({ value, label: m.label }))} />}
      >
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 26, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%" barGap={2}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" {...axisProps} interval={0} tick={<TickBulan />} height={40} />
            <YAxis {...axisProps} tickFormatter={M.axis} width={56} domain={[0, (max) => max * 1.1]} />
            <Tooltip
              cursor={{ fill: 'var(--info-bg)' }}
              content={
                <ChartTooltip
                  labelFmt={(l, p) => p?.[0]?.payload?.bulan || l}
                  fmt={(v) => (v === null ? '-' : M.fmt(v))}
                  extra={(pl) =>
                    pl[0].payload.delta !== null && (
                      <div className="tip-row" style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6 }}>
                        <span>Perubahan</span>
                        <Delta value={pl[0].payload.delta} />
                      </div>
                    )
                  }
                />
              }
            />
            <Legend iconType="square" />
            <Bar dataKey="a" name={String(tA)} fill={colors[0]} radius={[4, 4, 0, 0]}>
              {data.length <= 6 && <LabelList dataKey="a" content={ValLabel} />}
            </Bar>
            <Bar dataKey="b" name={String(tB)} fill={colors[1]} radius={[4, 4, 0, 0]}>
              {data.length <= 6 && <LabelList dataKey="b" content={ValLabel} />}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid grid-2-even">
        <Card title="Tabel perbandingan bulanan" subtitle={M.label} flush>
          <DataTable
            columns={[
              { key: 'bulan', label: 'Bulan', value: (r) => r.bulan },
              { key: 'a', label: String(tA), align: 'right', value: (r) => r.a ?? '', render: (r) => (r.a === null ? '-' : M.fmt(r.a)) },
              { key: 'b', label: String(tB), align: 'right', value: (r) => r.b ?? '', render: (r) => (r.b === null ? '-' : M.fmt(r.b)) },
              {
                key: 'selisih',
                label: 'Selisih',
                align: 'right',
                value: (r) => (r.a !== null && r.b !== null ? r.b - r.a : ''),
                render: (r) => (r.a !== null && r.b !== null ? M.fmt(r.b - r.a) : '-')
              },
              {
                key: 'delta',
                label: '% ubah',
                align: 'right',
                value: (r) => (r.delta === null ? '' : +r.delta.toFixed(2)),
                render: (r) => (r.delta === null ? '-' : <Delta value={r.delta} />)
              }
            ]}
            rows={data}
            searchKeys={['bulan']}
            searchPlaceholder="Cari bulan…"
            pageSize={12}
            exportName={`Perbandingan_${tA}_vs_${tB}_${metrik}`}
          />
        </Card>
        <Card title="Rata-rata Rp tunggakan per bulan, per tarif" subtitle={`${tA} vs ${tB}`} flush>
          <DataTable
            columns={[
              { key: 'key', label: 'Tarif' },
              { key: 'a', label: String(tA), align: 'right', render: (r) => formatRupiahSingkat(r.a) },
              { key: 'b', label: String(tB), align: 'right', render: (r) => formatRupiahSingkat(r.b) },
              { key: 'delta', label: '% ubah', align: 'right', value: (r) => +r.delta.toFixed(2), render: (r) => <Delta value={r.delta} /> }
            ]}
            rows={perTarif}
            searchKeys={['key']}
            searchPlaceholder="Cari tarif…"
            pageSize={12}
            exportName={`Perbandingan_Tarif_${tA}_vs_${tB}`}
          />
        </Card>
      </div>

      {satuTahun && (
        <div style={{ textAlign: 'center' }}>
          <button className="btn btn-primary" onClick={() => navigate('data')}>
            <UploadCloud size={16} /> Unggah data tahun lain
          </button>
        </div>
      )}
    </div>
  );
}
