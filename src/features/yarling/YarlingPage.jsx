import { useMemo, useState } from 'react';
import { MapPinned, Users, Banknote, Repeat, Settings, Download, CalendarClock, TrendingUp, TrendingDown } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import ChartCard from '../../components/ui/ChartCard.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import Callout from '../../components/ui/Callout.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { axisProps } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { LEVEL_DAERAH, rekapDaerahYarling, periodeBerikut } from '../../utils/analytics.js';
import { exportKeExcel } from '../../utils/excelParser.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode, labelPeriodeSingkat } from '../../utils/format.js';

// =====================================================================
//  YARLING (Bayar Keliling) PER DAERAH
//  Yarling = kegiatan penagihan / pembayaran keliling yang digelar di
//  SATU DAERAH yang banyak & sering menunggak (mis. Tebet), dijadwalkan
//  bulan depan untuk menaikkan daya bayar daerah itu. Halaman ini:
//   1. memeringkat daerah (kecamatan / kelurahan / RBM / gardu),
//   2. menunjukkan tren jumlah penunggak per bulan,
//   3. merekomendasikan daerah sasaran bulan depan,
//   4. mengunduh rencana yarling (Excel) + daftar pelanggan daerah itu.
//  Perhitungan ada di utils/analytics.js -> rekapDaerahYarling().
// =====================================================================

export default function YarlingPage({ navigate }) {
  return (
    <NeedData>
      <Isi navigate={navigate} />
    </NeedData>
  );
}

const DAERAH_TAK_DIKENAL = new Set(['Tidak diketahui', 'LAINNYA', '-', '']);
const fmtTren = (v) => (v === null || v === undefined ? '-' : `${v > 0 ? '+' : ''}${formatPersen(v)}`);

function Isi({ navigate }) {
  const { rowsByPeriode, periodeUrut, periodeAktif, settings, setSettings, bukaPelanggan, ringkasanFilter } = useData();
  const { colors } = useTheme();
  const [level, setLevel] = useState('kecamatan');
  const [hanyaUmum, setHanyaUmum] = useState(true);
  const [dipilih, setDipilih] = useState('');

  const jumlahTarget = Math.max(1, settings.yarlingJumlahDaerah || 3);
  const jendela = Math.max(2, settings.yarlingJendela || 6);
  const bulanDepan = periodeBerikut(periodeAktif);

  const hasil = useMemo(
    () => rekapDaerahYarling(rowsByPeriode, periodeUrut, periodeAktif, { level, jendela, hanyaUmumNonAmr: hanyaUmum }),
    [rowsByPeriode, periodeUrut, periodeAktif, level, jendela, hanyaUmum]
  );
  const { daftar, periode: P, minSering } = hasil;
  // daerah yang tidak diketahui ("Tidak diketahui", "LAINNYA", "-") tidak bisa dijadikan lokasi kegiatan
  const layak = daftar.filter((d) => !DAERAH_TAK_DIKENAL.has(d.key) && d.plg > 0);
  const target = layak.slice(0, jumlahTarget);
  const setTarget = new Set(target.map((d) => d.key));
  const totPlg = daftar.reduce((a, d) => a + d.plg, 0);
  const totRp = daftar.reduce((a, d) => a + d.rp, 0);
  const tPlg = target.reduce((a, d) => a + d.plg, 0);
  const tRp = target.reduce((a, d) => a + d.rp, 0);
  const tSering = target.reduce((a, d) => a + d.seringAktif, 0);
  const namaLevel = LEVEL_DAERAH[level].label;
  const lingkup = hanyaUmum ? 'pelanggan umum non AMR' : 'semua pelanggan (termasuk AMR & instansi)';

  const daerahAktif = daftar.find((d) => d.key === dipilih) || null;
  const barisDaerah = useMemo(() => {
    const src = daerahAktif ? [daerahAktif] : target;
    return src
      .flatMap((d) => d.baris.map((r) => ({ ...r, daerahYarling: d.key, bulanMenunggak: d.idBulan.get(r.idpel) || 1 })))
      .sort((a, b) => b.bulanMenunggak - a.bulanMenunggak || b.rptag - a.rptag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daerahAktif, target.map((d) => d.key).join('|')]);

  // tren penunggak per bulan untuk daerah sasaran (+ daerah yang diklik)
  const garis = [...target];
  if (daerahAktif && !setTarget.has(daerahAktif.key)) garis.push(daerahAktif);
  const dataTren = P.map((p) => {
    const o = { label: labelPeriodeSingkat(p) };
    for (const d of garis) o[d.key] = d.tren[p].plg;
    return o;
  });

  const alasan = (d) => {
    const out = [`${formatAngka(d.plg)} penunggak ${labelPeriodeSingkat(periodeAktif)} (${formatRupiahSingkat(d.rp)})`];
    if (d.seringAktif) out.push(`${formatAngka(d.seringAktif)} di antaranya menunggak ≥ ${minSering} dari ${P.length} bulan`);
    if (d.tren3 !== null && Math.abs(d.tren3) >= 5) out.push(`${d.tren3 > 0 ? 'naik' : 'turun'} ${formatPersen(Math.abs(d.tren3))} dari rata-rata 3 bulan sebelumnya`);
    return out.join(' · ');
  };

  const unduhRencana = () => {
    const rencana = target.map((d, i) => ({
      No: i + 1,
      'Bulan pelaksanaan': labelPeriode(bulanDepan),
      [namaLevel]: d.key,
      [`Penunggak ${labelPeriode(periodeAktif)}`]: d.plg,
      'Tunggakan (Rp)': Math.round(d.rp),
      'Denda BK (Rp)': Math.round(d.rpbk),
      [`Sering menunggak (≥${minSering}/${P.length} bln)`]: d.seringAktif,
      'Tren vs rata-rata 3 bln (%)': d.tren3 === null ? '' : +d.tren3.toFixed(1),
      Skor: d.skor,
      'Tanggal kegiatan': '',
      'Titik kumpul / posko': '',
      'Penanggung jawab': '',
      'Target tertagih (Rp)': '',
      'Realisasi (Rp)': ''
    }));
    const peringkat = daftar.map((d) => ({
      Peringkat: d.peringkat,
      [namaLevel]: d.key,
      Sasaran: setTarget.has(d.key) ? 'Ya' : '',
      [`Penunggak ${labelPeriode(periodeAktif)}`]: d.plg,
      'Tunggakan (Rp)': Math.round(d.rp),
      'Rata-rata lembar': +d.rataLembar.toFixed(2),
      [`Sering menunggak (≥${minSering}/${P.length} bln)`]: d.seringAktif,
      'Rata-rata penunggak 3 bln sebelumnya': d.rata3 === null ? '' : +d.rata3.toFixed(1),
      'Tren (%)': d.tren3 === null ? '' : +d.tren3.toFixed(1),
      ...Object.fromEntries(P.map((p) => [`Penunggak ${labelPeriodeSingkat(p)}`, d.tren[p].plg])),
      Skor: d.skor
    }));
    const pelanggan = target
      .flatMap((d) => d.baris.map((r) => ({ d, r })))
      .sort((a, b) => a.d.peringkat - b.d.peringkat || (b.d.idBulan.get(b.r.idpel) || 0) - (a.d.idBulan.get(a.r.idpel) || 0) || b.r.rptag - a.r.rptag)
      .map(({ d, r }, i) => ({
        No: i + 1,
        [namaLevel]: d.key,
        IDPEL: r.idpel,
        Nama: r.nama,
        Alamat: r.alamat,
        Kelurahan: r.kelurahan || '',
        RBM: r.rbm,
        Gardu: r.gardu,
        'Tarif/Daya': `${r.tarif}/${r.daya}`,
        Lembar: r.lembar,
        'Tunggakan (Rp)': r.rptag,
        'Denda BK (Rp)': r.rpbk,
        [`Bulan menunggak (dari ${P.length})`]: d.idBulan.get(r.idpel) || 1,
        'Sudah bayar saat yarling?': ''
      }));
    const ket = [
      { Keterangan: 'Periode acuan', Isi: labelPeriode(periodeAktif) },
      { Keterangan: 'Rencana untuk', Isi: labelPeriode(bulanDepan) },
      { Keterangan: 'Tingkat daerah', Isi: namaLevel },
      { Keterangan: 'Pelanggan yang dihitung', Isi: lingkup },
      { Keterangan: 'Riwayat', Isi: `${P.length} bulan: ${P.map((p) => labelPeriodeSingkat(p)).join(', ')}` },
      { Keterangan: 'Sering menunggak', Isi: `muncul di data tunggakan ≥ ${minSering} dari ${P.length} bulan` },
      { Keterangan: 'Skor', Isi: '45% pelanggan sering menunggak + 35% jumlah penunggak bulan acuan + 20% Rupiah bulan acuan, dibanding daerah tertinggi (0–100)' },
      { Keterangan: 'Filter aplikasi', Isi: ringkasanFilter || 'Tanpa filter' }
    ];
    exportKeExcel(`Rencana_Yarling_${namaLevel.split(' ')[0]}_${bulanDepan}`, [
      { nama: 'Rencana Yarling', data: rencana },
      { nama: 'Peringkat Daerah', data: peringkat },
      { nama: 'Pelanggan Daerah Sasaran', data: pelanggan },
      { nama: 'Keterangan', data: ket }
    ]);
  };

  const kolomDaerah = [
    { key: 'peringkat', label: '#', align: 'center' },
    {
      key: 'key',
      label: namaLevel,
      render: (d) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          <b>{d.key}</b> {setTarget.has(d.key) && <Badge tone="info">Sasaran</Badge>}
        </span>
      )
    },
    { key: 'plg', label: `Penunggak ${labelPeriodeSingkat(periodeAktif)}`, align: 'right', render: (d) => <span className="num">{formatAngka(d.plg)}</span> },
    { key: 'rp', label: 'Tunggakan (Rp)', align: 'right', printValue: (d) => formatRupiah(d.rp), render: (d) => <span className="num">{formatRupiah(d.rp)}</span> },
    { key: 'seringAktif', label: `Sering (≥${minSering}/${P.length} bln)`, align: 'right', render: (d) => <span className="num">{formatAngka(d.seringAktif)}</span> },
    { key: 'rataLembar', label: 'Rata lembar', align: 'right', value: (d) => +d.rataLembar.toFixed(2), render: (d) => d.rataLembar.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) },
    {
      key: 'tren3',
      label: 'Tren 3 bln',
      align: 'right',
      value: (d) => (d.tren3 === null ? '' : +d.tren3.toFixed(1)),
      printValue: (d) => fmtTren(d.tren3),
      render: (d) =>
        d.tren3 === null ? (
          '-'
        ) : (
          <span className="num" style={{ color: d.tren3 > 0 ? 'var(--danger)' : 'var(--good)', whiteSpace: 'nowrap' }}>
            {d.tren3 > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {fmtTren(d.tren3)}
          </span>
        )
    },
    { key: 'skor', label: 'Skor', align: 'right', render: (d) => <b className="num">{d.skor}</b> }
  ];

  const kolomPelanggan = [
    K.no,
    ...(daerahAktif ? [] : [{ key: 'daerahYarling', label: namaLevel }]),
    K.idpel,
    K.pelanggan,
    K.alamat,
    { key: 'kelurahan', label: 'Kelurahan' },
    K.rbm,
    K.gardu,
    K.tarifDaya,
    K.lembar,
    { key: 'bulanMenunggak', label: `Bulan menunggak (dari ${P.length})`, align: 'center' },
    K.rptag
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Acuan ${labelPeriode(periodeAktif)} · rencana ${labelPeriode(bulanDepan)}`}
        title="Yarling — Bayar Keliling per Daerah"
        desc="Cari daerah yang paling banyak dan paling sering menunggak, lalu jadwalkan kegiatan yarling di daerah itu bulan depan untuk menaikkan daya bayar. Bukan kunjungan satu per satu."
        actions={
          <>
            <button className="btn btn-primary" onClick={unduhRencana} disabled={!target.length}>
              <Download size={16} /> Unduh rencana yarling (Excel)
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('pengaturan')}>
              <Settings size={16} /> Atur
            </button>
          </>
        }
      />

      <Card>
        <div className="chart-toolbar" style={{ marginBottom: 0 }}>
          <span className="lbl-kecil">Tingkat daerah:</span>
          <Segmented
            value={level}
            onChange={(v) => {
              setLevel(v);
              setDipilih('');
            }}
            options={Object.entries(LEVEL_DAERAH).map(([value, x]) => ({ value, label: x.label.split(' ')[0] }))}
          />
          <span className="sep" />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={hanyaUmum} onChange={(e) => setHanyaUmum(e.target.checked)} />
            Hanya pelanggan umum non AMR
          </label>
          <span className="sep" />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            Jumlah daerah sasaran
            <input
              className="input"
              type="number"
              min={1}
              max={20}
              value={jumlahTarget}
              onChange={(e) => setSettings({ yarlingJumlahDaerah: Math.max(1, Math.min(20, +e.target.value || 1)) })}
              style={{ width: 64, padding: '5px 8px' }}
            />
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            Riwayat
            <input
              className="input"
              type="number"
              min={2}
              max={24}
              value={jendela}
              onChange={(e) => setSettings({ yarlingJendela: Math.max(2, Math.min(24, +e.target.value || 6)) })}
              style={{ width: 64, padding: '5px 8px' }}
            />
            bulan
          </label>
        </div>
      </Card>

      <div className="grid-kpi stagger">
        <KpiCard icon={MapPinned} label={`${namaLevel} dipantau`} value={formatAngka(layak.length)} sub={`${formatAngka(totPlg)} penunggak · ${formatRupiahSingkat(totRp)}`} periode={labelPeriode(periodeAktif)} />
        <KpiCard
          icon={CalendarClock}
          tone="warning"
          label={`Sasaran ${labelPeriodeSingkat(bulanDepan)}`}
          value={target.length ? target[0].key : '-'}
          sub={target.length > 1 ? `+ ${target.slice(1).map((d) => d.key).join(', ')}` : 'Peringkat 1'}
        />
        <KpiCard icon={Users} label="Penunggak di daerah sasaran" value={formatAngka(tPlg)} sub={`${formatPersen(totPlg ? (tPlg / totPlg) * 100 : 0)} dari semua penunggak`} periode={labelPeriode(periodeAktif)} />
        <KpiCard icon={Banknote} tone="danger" label="Potensi tertagih" value={formatRupiahSingkat(tRp)} sub={`${formatPersen(totRp ? (tRp / totRp) * 100 : 0)} dari tunggakan`} periode={labelPeriode(periodeAktif)} />
        <KpiCard icon={Repeat} tone="violet" label="Sering menunggak" value={formatAngka(tSering)} sub={`di daerah sasaran, ≥ ${minSering} dari ${P.length} bulan`} />
      </div>

      <Callout>
        Dihitung dari {lingkup}, riwayat {P.length} bulan ({P.length ? `${labelPeriodeSingkat(P[0])}–${labelPeriodeSingkat(P[P.length - 1])}` : '-'}). Skor = 45% jumlah pelanggan
        yang sering menunggak + 35% jumlah penunggak bulan ini + 20% Rupiah bulan ini. Pelanggan dengan tunggakan berat tetap ditindak lewat Target Operasi.
        {P.length < 3 && ' Data riwayat masih sedikit; tambah file bulan sebelumnya agar penilaian "sering menunggak" lebih tepat.'}
      </Callout>

      <Card title={`Rekomendasi yarling ${labelPeriode(bulanDepan)}`} subtitle={`${jumlahTarget} ${namaLevel.toLowerCase()} dengan skor tertinggi. Klik untuk melihat pelanggannya.`}>
        <div className="petugas-grid">
          {target.map((d, i) => (
            <button key={d.key} className={`petugas ${dipilih === d.key ? 'on' : ''}`} onClick={() => setDipilih(dipilih === d.key ? '' : d.key)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <b>
                  {i + 1}. {d.key}
                </b>
                <Badge tone="info">Skor {d.skor}</Badge>
              </div>
              <div className="muted" style={{ fontSize: 13, marginTop: 6, textAlign: 'left' }}>
                {alasan(d)}
              </div>
            </button>
          ))}
          {!target.length && <p className="muted">Belum ada daerah dengan penunggak pada filter ini.</p>}
        </div>
      </Card>

      {garis.length > 0 && P.length > 1 && (
        <ChartCard
          title={`Tren jumlah penunggak per ${namaLevel.toLowerCase()}`}
          subtitle={`${lingkup}, ${labelPeriodeSingkat(P[0])}–${labelPeriodeSingkat(P[P.length - 1])} · daerah sasaran${daerahAktif && !setTarget.has(daerahAktif.key) ? ' + daerah dipilih' : ''}`}
          fileName={`tren-yarling-${level}-${periodeAktif}`}
        >
          <ResponsiveContainer>
            <LineChart data={dataTren} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" {...axisProps} />
              <YAxis {...axisProps} allowDecimals={false} width={48} />
              <Tooltip content={<ChartTooltip fmt={(v) => `${formatAngka(v)} penunggak`} />} />
              <Legend iconType="plainline" />
              {garis.map((d, i) => (
                <Line key={d.key} type="monotone" dataKey={d.key} name={d.key} stroke={colors[i % colors.length]} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      <Card title={`Peringkat ${namaLevel.toLowerCase()}`} subtitle="Klik baris untuk melihat pelanggan di daerah itu." flush>
        <DataTable
          columns={kolomDaerah}
          rows={daftar}
          onRowClick={(d) => setDipilih(dipilih === d.key ? '' : d.key)}
          rowClassName={(d) => (d.key === dipilih ? 'selected' : '')}
          exportName={`Peringkat_Yarling_${level}_${periodeAktif}`}
          printTitle={`Peringkat ${namaLevel} untuk Yarling`}
          printSubtitle={`Acuan ${labelPeriode(periodeAktif)} · ${lingkup}`}
          searchKeys={['key']}
          pageSize={15}
        />
      </Card>

      <Card
        title={daerahAktif ? `Pelanggan menunggak di ${daerahAktif.key}` : 'Pelanggan di daerah sasaran'}
        subtitle="Untuk undangan / pengumuman kegiatan yarling. Diurutkan dari yang paling sering menunggak."
        flush
        actions={
          daerahAktif && (
            <button className="btn btn-ghost btn-sm" onClick={() => setDipilih('')}>
              Tampilkan daerah sasaran
            </button>
          )
        }
      >
        <DataTable
          columns={kolomPelanggan}
          rows={barisDaerah}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          exportName={`Pelanggan_Yarling_${daerahAktif ? daerahAktif.key.replace(/\s+/g, '_') : 'sasaran'}_${periodeAktif}`}
          printTitle={`Daftar Pelanggan Yarling — ${daerahAktif ? daerahAktif.key : 'Daerah Sasaran'}`}
          printSubtitle={`Rencana ${labelPeriode(bulanDepan)}`}
          searchKeys={['idpel', 'nama', 'alamat', 'gardu', 'rbm', 'kelurahan']}
          pageSize={25}
        />
      </Card>
    </div>
  );
}
