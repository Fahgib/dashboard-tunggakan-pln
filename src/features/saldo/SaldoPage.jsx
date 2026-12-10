import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Wallet, CalendarRange, TrendingUp, BarChart3 } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import Delta from '../../components/ui/Delta.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { axisProps, axisRp, makeTopLabel } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { pergerakanSaldo } from '../../utils/analytics.js';
import { formatRupiah, formatRupiahSingkat, formatAngka, labelPeriode, labelPeriodeSingkat, selisihPersen } from '../../utils/format.js';

// =====================================================================
//  SALDO TUNGGAKAN — saldo akhir per bulan & per tahun
//  Tiap file Excel bulanan = posisi tunggakan akhir bulan itu (saldo akhir).
//  Saldo awal bulan = saldo akhir bulan sebelumnya.
//  Saldo awal + bertambah - berkurang = saldo akhir.
// =====================================================================

const SEGMEN = {
  semua: { label: 'Semua', fn: () => true },
  amr: { label: 'AMR', fn: (r) => r.amr },
  nonamr: { label: 'Non AMR', fn: (r) => !r.amr },
  umum: { label: 'Umum', fn: (r) => !r.instansi },
  instansi: { label: 'Instansi', fn: (r) => r.instansi }
};

export default function SaldoPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { rowsByPeriode, periodeUrut, periodeAktif, tahunList } = useData();
  const { colors } = useTheme();
  const [segmen, setSegmen] = useState('semua');
  const [denganBK, setDenganBK] = useState(false);
  const [tahun, setTahun] = useState(String(periodeAktif.slice(0, 4)));
  const nilai = denganBK ? (r) => r.total : (r) => r.rptag;

  // baris per bulan (semua periode, urut waktu)
  const bulanan = useMemo(() => {
    const f = SEGMEN[segmen].fn;
    const out = [];
    let prevRows = null;
    periodeUrut.forEach((p) => {
      const rows = (rowsByPeriode.get(p) || []).filter(f);
      const g = prevRows ? pergerakanSaldo(prevRows, rows, nilai) : null;
      const akhir = rows.reduce((a, r) => a + nilai(r), 0);
      out.push({
        key: p,
        periode: p,
        label: labelPeriodeSingkat(p),
        tahun: p.slice(0, 4),
        awal: g ? g.awal : null,
        tambah: g ? g.tambah : null,
        tambahBaru: g?.tambahBaru ?? null,
        tambahNaik: g?.tambahNaik ?? null,
        kurang: g ? g.kurang : null,
        kurangLunas: g?.kurangLunas ?? null,
        kurangTurun: g?.kurangTurun ?? null,
        akhir,
        delta: g && g.awal ? selisihPersen(akhir, g.awal) : null,
        pelanggan: rows.length,
        lembar: rows.reduce((a, r) => a + r.lembar, 0)
      });
      prevRows = rows;
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsByPeriode, periodeUrut, segmen, denganBK]);

  // ringkasan per tahun
  const tahunan = useMemo(() => {
    const out = [];
    tahunList.forEach((th, i) => {
      const b = bulanan.filter((x) => x.tahun === String(th));
      if (!b.length) return;
      const akhir = b[b.length - 1];
      const prevTahun = out[out.length - 1];
      const awalTahun = b[0].awal; // = saldo akhir bulan sebelum bulan pertama tahun ini
      const maks = b.reduce((m, x) => (x.akhir > m.akhir ? x : m), b[0]);
      const min = b.reduce((m, x) => (x.akhir < m.akhir ? x : m), b[0]);
      out.push({
        key: String(th),
        tahun: String(th),
        bulanData: b.length,
        awal: awalTahun,
        // bila saldo awal tahun tidak diketahui (tahun pertama data), pakai posisi bulan pertama
        awalPosisi: awalTahun === null ? b[0].akhir : null,
        bulanAwal: b[0].periode,
        tambah: b.reduce((a, x) => a + (x.tambah || 0), 0),
        kurang: b.reduce((a, x) => a + (x.kurang || 0), 0),
        akhir: akhir.akhir,
        bulanAkhir: akhir.periode,
        rata: b.reduce((a, x) => a + x.akhir, 0) / b.length,
        maks,
        min,
        delta: prevTahun ? selisihPersen(akhir.akhir, prevTahun.akhir) : null,
        i
      });
    });
    return out;
  }, [bulanan, tahunList]);

  const tampil = tahun === 'semua' ? bulanan : bulanan.filter((x) => x.tahun === tahun);
  const ini = bulanan.find((x) => x.periode === periodeAktif) || bulanan[bulanan.length - 1];
  const thIni = tahunan.find((t) => t.tahun === periodeAktif.slice(0, 4));

  const TopLabel = makeTopLabel(formatRupiahSingkat, null, tampil);
  const TickBulan = ({ x, y, payload }) => {
    const d = tampil.find((z) => z.label === payload.value);
    const naik = d?.delta > 0;
    return (
      <g transform={`translate(${x},${y})`}>
        <text y={12} textAnchor="middle" fontSize={12} className="lbl" style={{ fontWeight: 500 }}>
          {payload.value}
        </text>
        {d && d.delta !== null && (
          <text y={28} textAnchor="middle" fontSize={11} fontWeight={700} fill={naik ? '#c8312b' : '#0e8a5f'}>
            {`${naik ? '+' : ''}${d.delta.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
          </text>
        )}
      </g>
    );
  };
  const TahunLabel = makeTopLabel(formatRupiahSingkat, null, tahunan);
  const TickTahun = ({ x, y, payload }) => {
    const d = tahunan.find((z) => z.tahun === payload.value);
    return (
      <g transform={`translate(${x},${y})`}>
        <text y={12} textAnchor="middle" fontSize={12} className="lbl">
          {payload.value} (s.d. {labelPeriodeSingkat(d?.bulanAkhir).split(' ')[0]})
        </text>
        {d && d.delta !== null && (
          <text y={28} textAnchor="middle" fontSize={11} fontWeight={700} fill={d.delta > 0 ? '#c8312b' : '#0e8a5f'}>
            {`${d.delta > 0 ? '+' : ''}${d.delta.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
          </text>
        )}
      </g>
    );
  };

  const rp = (v) => (v === null || v === undefined ? '-' : formatRupiah(v));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Posisi tunggakan"
        title="Saldo Tunggakan"
        desc="Saldo akhir tunggakan setiap bulan dan setiap tahun. Saldo awal bulan = saldo akhir bulan sebelumnya; bertambah = pelanggan baru + kenaikan; berkurang = pelanggan bayar/keluar + penurunan."
        actions={
          <>
            <Segmented value={segmen} onChange={setSegmen} options={Object.entries(SEGMEN).map(([value, s]) => ({ value, label: s.label }))} />
            <Segmented
              value={denganBK ? 'bk' : 'tag'}
              onChange={(v) => setDenganBK(v === 'bk')}
              options={[
                { value: 'tag', label: 'RPTAG' },
                { value: 'bk', label: 'RPTAG + BK' }
              ]}
            />
          </>
        }
      />

      <div className="grid-kpi stagger">
        <KpiCard
          icon={Wallet}
          label={`Saldo akhir ${labelPeriode(ini.periode)}`}
          value={formatRupiahSingkat(ini.akhir)}
          sub={ini.awal !== null ? `Awal ${formatRupiahSingkat(ini.awal)} · +${formatRupiahSingkat(ini.tambah)} · −${formatRupiahSingkat(ini.kurang)}` : 'Bulan pertama data'}
          delta={ini.delta ?? undefined}
          info="Saldo akhir = jumlah tunggakan di file bulan itu. Panah = perubahan dibanding saldo akhir bulan sebelumnya."
        />
        {thIni && (
          <KpiCard
            icon={CalendarRange}
            tone="violet"
            label={`Saldo akhir tahun ${thIni.tahun}`}
            value={formatRupiahSingkat(thIni.akhir)}
            sub={`posisi ${labelPeriode(thIni.bulanAkhir)}`}
            delta={thIni.delta ?? undefined}
            info="Saldo akhir tahun = saldo bulan terakhir yang ada datanya di tahun itu (Desember bila lengkap). Panah = dibanding saldo akhir tahun sebelumnya."
          />
        )}
        {thIni && <KpiCard icon={BarChart3} tone="warning" label={`Rata-rata saldo ${thIni.tahun}`} value={formatRupiahSingkat(thIni.rata)} sub={`${thIni.bulanData} bulan data`} />}
        {thIni && (
          <KpiCard icon={TrendingUp} tone="danger" label={`Saldo tertinggi ${thIni.tahun}`} value={formatRupiahSingkat(thIni.maks.akhir)} sub={`${labelPeriode(thIni.maks.periode)} · terendah ${formatRupiahSingkat(thIni.min.akhir)} (${labelPeriodeSingkat(thIni.min.periode)})`} />
        )}
      </div>

      <ChartCard
        title={`Saldo akhir per bulan${tahun === 'semua' ? '' : ` ${tahun}`}`}
        subtitle="Angka di atas batang = saldo akhir · di bawah bulan = % perubahan dari bulan sebelumnya (merah naik, hijau turun)"
        fileName={`saldo-akhir-bulanan-${tahun}-${segmen}`}
        height="tall"
        actions={
          <select className="select" value={tahun} onChange={(e) => setTahun(e.target.value)} aria-label="Tahun">
            <option value="semua">Semua tahun</option>
            {tahunList.map((t) => (
              <option key={t} value={String(t)}>
                {t}
              </option>
            ))}
          </select>
        }
      >
        <ResponsiveContainer>
          <BarChart data={tampil} margin={{ top: 26, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" {...axisProps} interval={0} tick={<TickBulan />} height={40} />
            <YAxis {...axisProps} tickFormatter={axisRp} width={56} domain={[0, (max) => max * 1.12]} />
            <Tooltip cursor={{ fill: 'var(--info-bg)' }} content={<ChartTooltip labelFmt={(l, p) => labelPeriode(p?.[0]?.payload?.periode)} fmt={(v) => formatRupiah(v)} />} />
            <Bar dataKey="akhir" name="Saldo akhir" fill={colors[0]} radius={[4, 4, 0, 0]}>
              {tampil.length <= 14 && <LabelList dataKey="akhir" content={TopLabel} />}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Saldo bertambah vs berkurang per bulan"
        subtitle="Bertambah = pelanggan baru + kenaikan · Berkurang = pelanggan bayar/keluar + penurunan"
        fileName={`saldo-gerak-${tahun}-${segmen}`}
      >
        <ResponsiveContainer>
          <BarChart data={tampil.filter((x) => x.tambah !== null)} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%" barGap={2}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" {...axisProps} interval={0} />
            <YAxis {...axisProps} tickFormatter={axisRp} width={56} />
            <Tooltip cursor={{ fill: 'var(--info-bg)' }} content={<ChartTooltip fmt={(v) => formatRupiah(v)} />} />
            <Legend iconType="square" itemSorter={(it) => (it.dataKey === 'tambah' ? 0 : 1)} />
            <Bar dataKey="tambah" name="Bertambah" fill={colors[4]} radius={[4, 4, 0, 0]} />
            <Bar dataKey="kurang" name="Berkurang" fill={colors[2]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <Card title="Saldo per bulan" subtitle="Saldo awal + bertambah − berkurang = saldo akhir" flush>
        <DataTable
          columns={[
            { key: 'periode', label: 'Bulan', value: (r) => labelPeriode(r.periode), sortValue: (r) => r.periode },
            { key: 'awal', label: 'Saldo awal', align: 'right', value: (r) => r.awal ?? '', render: (r) => rp(r.awal) },
            { key: 'tambah', label: 'Bertambah', align: 'right', value: (r) => r.tambah ?? '', render: (r) => rp(r.tambah) },
            { key: 'kurang', label: 'Berkurang', align: 'right', value: (r) => r.kurang ?? '', render: (r) => rp(r.kurang) },
            { key: 'akhir', label: 'Saldo akhir', align: 'right', render: (r) => <b>{formatRupiah(r.akhir)}</b> },
            { key: 'delta', label: '% ubah', align: 'right', value: (r) => (r.delta === null ? '' : +r.delta.toFixed(2)), render: (r) => (r.delta === null ? '-' : <Delta value={r.delta} />) },
            { key: 'pelanggan', label: 'Pelanggan', align: 'right', render: (r) => formatAngka(r.pelanggan) },
            { key: 'lembar', label: 'Lembar', align: 'right', render: (r) => formatAngka(r.lembar) }
          ]}
          rows={tampil}
          searchKeys={['label']}
          searchPlaceholder="Cari bulan…"
          pageSize={12}
          exportName={`Saldo_Bulanan_${tahun}_${segmen}${denganBK ? '_BK' : ''}`}
          printTitle={`Saldo Tunggakan per Bulan ${tahun === 'semua' ? '' : tahun} (${SEGMEN[segmen].label})`}
        />
      </Card>

      <div className="grid">
        <ChartCard title="Saldo akhir per tahun" subtitle="Posisi bulan terakhir tiap tahun · % = perubahan dari tahun sebelumnya" fileName={`saldo-akhir-tahunan-${segmen}`} height="short">
          <ResponsiveContainer>
            <BarChart data={tahunan} margin={{ top: 26, right: 8, left: 0, bottom: 0 }} barCategoryGap="35%">
              <CartesianGrid vertical={false} />
              <XAxis dataKey="tahun" {...axisProps} tick={<TickTahun />} height={40} />
              <YAxis {...axisProps} tickFormatter={axisRp} width={56} domain={[0, (max) => max * 1.15]} />
              <Tooltip cursor={{ fill: 'var(--info-bg)' }} content={<ChartTooltip fmt={(v) => formatRupiah(v)} />} />
              <Bar dataKey="akhir" name="Saldo akhir tahun" fill={colors[3]} radius={[4, 4, 0, 0]} maxBarSize={120}>
                <LabelList dataKey="akhir" content={TahunLabel} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <Card title="Saldo per tahun" flush>
          <DataTable
            columns={[
              { key: 'tahun', label: 'Tahun' },
              {
                key: 'awal',
                label: 'Saldo awal',
                align: 'right',
                value: (r) => r.awal ?? r.awalPosisi ?? '',
                render: (r) =>
                  r.awal !== null ? (
                    formatRupiahSingkat(r.awal)
                  ) : (
                    <span title="Saldo akhir bulan sebelum tahun ini tidak ada di data, jadi dipakai posisi bulan pertama">
                      {formatRupiahSingkat(r.awalPosisi)} <span className="muted">(posisi {labelPeriodeSingkat(r.bulanAwal)})</span>
                    </span>
                  )
              },
              { key: 'tambah', label: '+ Bertambah', align: 'right', render: (r) => formatRupiahSingkat(r.tambah) },
              { key: 'kurang', label: '− Berkurang', align: 'right', render: (r) => formatRupiahSingkat(r.kurang) },
              { key: 'akhir', label: 'Saldo akhir', align: 'right', render: (r) => <b>{formatRupiahSingkat(r.akhir)}</b> },
              { key: 'bulanAkhir', label: 'Posisi', render: (r) => labelPeriodeSingkat(r.bulanAkhir) },
              { key: 'delta', label: '% vs thn lalu', align: 'right', value: (r) => (r.delta === null ? '' : +r.delta.toFixed(2)), render: (r) => (r.delta === null ? '-' : <Delta value={r.delta} />) },
              { key: 'rata', label: 'Rata-rata/bln', align: 'right', render: (r) => formatRupiahSingkat(r.rata) }
            ]}
            rows={tahunan}
            searchKeys={['tahun']}
            searchPlaceholder="Cari tahun…"
            pageSize={10}
            exportName={`Saldo_Tahunan_${segmen}${denganBK ? '_BK' : ''}`}
          />
        </Card>
      </div>
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
        Saldo awal bulan pertama data tidak diketahui (tidak ada file bulan sebelumnya). Untuk saldo awal Januari 2026, unggah juga file Desember 2025.
      </p>
    </div>
  );
}
