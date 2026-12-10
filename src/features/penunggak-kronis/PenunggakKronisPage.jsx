import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Flame, Banknote, CalendarX } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { axisProps, makeTopLabel, pct } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { BULAN_SINGKAT } from '../../config/settings.js';
import { rekomendasi } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  PENUNGGAK KRONIS (langganan nunggak)
//  Pelanggan yang muncul di data tunggakan berkali-kali dalam setahun.
//  Cocok untuk sosialisasi / pemasangan prabayar / tindakan tegas.
// =====================================================================

export default function PenunggakKronisPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { riwayat, periodeAktif, tahunList, settings, setSettings, bukaPelanggan } = useData();
  const { colors } = useTheme();
  const [tahun, setTahun] = useState(+periodeAktif.slice(0, 4));
  const minBulan = settings.kronisMinBulan;
  // filter pilihan pengguna: jumlah bulan menunggak (minimal / tepat) + lembar minimal
  const [nBulan, setNBulan] = useState(minBulan);
  const [mode, setMode] = useState('min');
  const [minLembar, setMinLembar] = useState(1);
  const cocokBulan = (j) => (mode === 'min' ? j >= nBulan : j === nBulan);

  const perPelanggan = useMemo(() => {
    const out = [];
    for (const [idpel, h] of riwayat) {
      const bulan = [...h.keys()].filter((p) => +p.slice(0, 4) === tahun).sort();
      if (!bulan.length) continue;
      const last = h.get(bulan[bulan.length - 1]);
      out.push({
        ...last,
        idpel,
        jumlahBulan: bulan.length,
        bulanSet: new Set(bulan.map((p) => +p.slice(4))),
        terakhir: bulan[bulan.length - 1],
        maxLembar: Math.max(...bulan.map((p) => h.get(p).lembar)),
        tindakan: rekomendasi(last, settings)
      });
    }
    return out;
  }, [riwayat, tahun, settings]);

  const kronisDefault = useMemo(() => perPelanggan.filter((r) => r.jumlahBulan >= minBulan), [perPelanggan, minBulan]);
  const kronis = useMemo(
    () =>
      perPelanggan
        .filter((r) => cocokBulan(r.jumlahBulan) && r.maxLembar >= minLembar)
        .sort((a, b) => b.jumlahBulan - a.jumlahBulan || b.rptag - a.rptag),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [perPelanggan, nBulan, mode, minLembar]
  );
  const bulanTersedia = useMemo(() => {
    let maks = 1;
    perPelanggan.forEach((r) => (maks = Math.max(maks, r.jumlahBulan)));
    return maks;
  }, [perPelanggan]);

  const dist = useMemo(() => {
    const d = Array.from({ length: 12 }, (_, i) => ({ key: `${i + 1}`, n: 0 }));
    perPelanggan.forEach((r) => d[r.jumlahBulan - 1].n++);
    return d.map((x) => ({ ...x, p: pct(x.n, perPelanggan.length) }));
  }, [perPelanggan]);
  const TopLabel = makeTopLabel(formatAngka, 'p', dist);

  const rpKronis = kronisDefault.reduce((a, r) => a + r.rptag, 0);
  const penuh = perPelanggan.filter((r) => r.jumlahBulan === 12).length;

  const columns = [
    K.no,
    K.idpel,
    K.pelanggan,
    K.alamat,
    K.tarifDaya,
    K.rbm,
    { key: 'jumlahBulan', label: 'Jml bulan', align: 'center' },
    {
      key: 'pola',
      label: `Pola ${tahun}`,
      sortable: false,
      value: (r) => BULAN_SINGKAT.filter((_, i) => r.bulanSet.has(i + 1)).join(' '),
      render: (r) => (
        <span style={{ display: 'inline-flex', gap: 2 }} aria-label="Bulan menunggak">
          {BULAN_SINGKAT.map((b, i) => (
            <i
              key={b}
              title={`${b}: ${r.bulanSet.has(i + 1) ? 'menunggak' : 'tidak'}`}
              style={{ width: 9, height: 16, borderRadius: 3, background: r.bulanSet.has(i + 1) ? 'var(--danger)' : 'var(--surface-2)', border: '1px solid var(--border)' }}
            />
          ))}
        </span>
      )
    },
    { key: 'maxLembar', label: 'Lembar maks', align: 'center' },
    { key: 'terakhir', label: 'Terakhir', value: (r) => labelPeriode(r.terakhir) },
    { ...K.rptag, label: 'Rp terakhir' },
    K.tindakan
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Pola menunggak dalam setahun"
        title="Penunggak Kronis"
        desc="Pelanggan yang berulang kali masuk daftar tunggakan. Prioritaskan untuk sosialisasi, migrasi ke prabayar, atau tindakan tegas."
        actions={
          <>
            <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Tahun</span>
              <select className="select" value={tahun} onChange={(e) => setTahun(+e.target.value)}>
                {tahunList.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }} title="Batas 'kronis' untuk kartu ringkasan & panel pelanggan">
              <span>Batas kronis</span>
              <select className="select" value={minBulan} onChange={(e) => setSettings({ kronisMinBulan: +e.target.value })}>
                {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
                  <option key={n} value={n}>
                    ≥ {n} bulan
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      />

      <div className="grid-kpi stagger">
        <KpiCard icon={Flame} tone="danger" label={`Kronis (≥ ${minBulan} bulan)`} value={formatAngka(kronisDefault.length)} sub={`${formatPersen(pct(kronisDefault.length, perPelanggan.length))} dari penunggak ${tahun}`} onClick={() => { setMode('min'); setNBulan(minBulan); }} />
        <KpiCard icon={CalendarX} tone="warning" label="Menunggak setiap bulan" value={formatAngka(penuh)} sub="Muncul 12 dari 12 bulan" onClick={() => { setMode('tepat'); setNBulan(12); }} />
        <KpiCard icon={Banknote} label="Rp terakhir mereka" value={formatRupiahSingkat(rpKronis)} sub={formatRupiah(rpKronis)} />
      </div>

      <ChartCard
        title={`Berapa bulan pelanggan menunggak di ${tahun}`}
        subtitle="Jumlah pelanggan menurut banyaknya bulan muncul di data tunggakan · % dari semua penunggak — klik batang untuk menyaring"
        fileName={`frekuensi-menunggak-${tahun}`}
      >
        <ResponsiveContainer>
          <BarChart data={dist} margin={{ top: 26, right: 8, left: 0, bottom: 14 }} barCategoryGap="18%">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="key" {...axisProps} label={{ value: 'jumlah bulan menunggak', position: 'insideBottom', offset: -8, fontSize: 11 }} />
            <YAxis {...axisProps} width={44} domain={[0, (max) => Math.ceil(max * 1.12)]} />
            <Tooltip cursor={{ fill: 'var(--info-bg)' }} content={<ChartTooltip labelFmt={(l) => `${l} bulan`} fmt={(v, p) => `${formatAngka(v)} plg (${p.payload.p.toFixed(1)}%)`} />} />
            <Bar
              dataKey="n"
              name="Pelanggan"
              radius={[4, 4, 0, 0]}
              fill={colors[4]}
              style={{ cursor: 'pointer' }}
              onClick={(d) => {
                setMode('tepat');
                setNBulan(+d.key);
              }}
            >
              <LabelList dataKey="n" content={TopLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <Card
        title={`Pelanggan yang menunggak ${mode === 'min' ? 'minimal' : 'tepat'} ${nBulan} bulan di ${tahun}`}
        subtitle={`${formatAngka(kronis.length)} pelanggan · ${formatRupiah(kronis.reduce((a, r) => a + r.rptag, 0))} · kotak merah = bulan pelanggan ada di data tunggakan`}
        flush
      >
        <div className="toolbar" style={{ padding: '0 22px 14px' }}>
          <label className="field">
            <span>Jumlah bulan menunggak</span>
            <div className="chip-row">
              {Array.from({ length: Math.max(bulanTersedia, 2) }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  className={`status-chip ${nBulan === n ? 'on' : ''}`}
                  style={{ '--c': '#c8312b', padding: '5px 12px', minWidth: 40, justifyContent: 'center' }}
                  onClick={() => setNBulan(n)}
                  aria-pressed={nBulan === n}
                >
                  {n}
                </button>
              ))}
            </div>
          </label>
          <label className="field">
            <span>Cara hitung</span>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'min', label: `Minimal ${nBulan} bulan` },
                { value: 'tepat', label: `Tepat ${nBulan} bulan` }
              ]}
            />
          </label>
          <label className="field">
            <span>Lembar maksimal di tahun itu</span>
            <select className="select" value={minLembar} onChange={(e) => setMinLembar(+e.target.value)}>
              {[1, 2, 3, 4, 6, 12].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'Semua lembar' : `≥ ${n} lembar`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <DataTable
          columns={columns}
          rows={kronis}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          exportName={`Penunggak_${mode === 'min' ? 'min' : 'tepat'}_${nBulan}_bulan_${tahun}`}
          printTitle={`Penunggak ${mode === 'min' ? 'minimal' : 'tepat'} ${nBulan} bulan — ${tahun}`}
        />
      </Card>
    </div>
  );
}
