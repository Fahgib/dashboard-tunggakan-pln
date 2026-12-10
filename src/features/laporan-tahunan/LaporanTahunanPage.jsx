import { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, Loader2, CheckCircle2 } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Callout from '../../components/ui/Callout.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { BULAN_SINGKAT, NAMA_BULAN } from '../../config/settings.js';
import { formatAngka, formatRupiah } from '../../utils/format.js';
import { unduhBlob } from '../../utils/xlsxWriter.js';

// =====================================================================
//  UNDUH LAPORAN TAHUNAN
//  Satu file Excel per tahun berisi SEMUA data tahun itu, dengan format
//  "Laporan Tunggakan AMR vs Non-AMR" (Ringkasan, Grafik, Rincian,
//  Pelanggan Terbesar, Daftar Pelanggan, Rekap Saldo, Data, Keterangan).
//  Pembuat file ada di utils/laporanTahunan.js.
// =====================================================================

const ISI_FILE = [
  ['Ringkasan', 'Rekap per bulan AMR vs Non-AMR (pelanggan, lembar, tagihan, BK), komposisi & perubahan, catatan, hal yang perlu diperhatikan, kolom tanda tangan.'],
  ['Grafik', '4 grafik asli Excel: tagihan per bulan, pelanggan per bulan, tagihan per tarif, sebaran lembar (warna sama dengan aplikasi).'],
  ['Rincian', 'Posisi bulan terakhir: per lembar, tarif, daya, wilayah/kecamatan, KOGOL, 15 RBM terbesar, dan frekuensi menunggak setahun.'],
  ['Pelanggan Terbesar', '20 pelanggan AMR dan 20 Non-AMR dengan tunggakan terbesar.'],
  ['Daftar Pelanggan', 'Semua pelanggan yang menunggak dalam tahun itu, jumlah & bulan menunggak, status akhir.'],
  ['Rekap Saldo', 'Saldo awal, bertambah, berkurang, saldo akhir per bulan (semua, AMR, Non-AMR).'],
  ['Data', 'Seluruh baris data tunggakan tahun itu (semua bulan).'],
  ['Keterangan', 'Definisi, kriteria AMR, sumber data, dan filter yang dipakai.']
];

export default function LaporanTahunanPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { tahunList, periodeUrut, rowsByPeriode, rowsByPeriodeSemua, settings, jumlahFilter, ringkasanFilterSaja: ringkasanFilter, tanpaKcic, setTanpaKcic } = useData();
  const toast = useToast();
  const [pakaiFilter, setPakaiFilter] = useState(true);
  const [proses, setProses] = useState(null); // { tahun, progres }
  const [selesai, setSelesai] = useState({});
  const [galat, setGalat] = useState('');

  const filterAktif = jumlahFilter > 0 && pakaiFilter;
  const sumber = filterAktif ? rowsByPeriode : rowsByPeriodeSemua;

  const ringkasTahun = useMemo(
    () =>
      [...tahunList].reverse().map((th) => {
        const P = periodeUrut.filter((p) => p.startsWith(String(th)) && sumber.get(p)?.length);
        const bulan = new Set(P.map((p) => +p.slice(4)));
        let baris = 0;
        const ids = new Set();
        for (const p of P) for (const r of sumber.get(p)) {
          baris++;
          ids.add(r.idpel);
        }
        const akhir = P.length ? sumber.get(P[P.length - 1]) : [];
        return {
          tahun: th,
          P,
          bulan,
          baris,
          pelanggan: ids.size,
          saldoAkhir: akhir.reduce((a, r) => a + r.rptag, 0),
          bulanAkhir: P.length ? NAMA_BULAN[+P[P.length - 1].slice(4) - 1] : ''
        };
      }),
    [tahunList, periodeUrut, sumber]
  );

  const unduh = async (th) => {
    setGalat('');
    setProses({ tahun: th, progres: 0 });
    // beri waktu tampilan memperbarui tombol sebelum mulai menghitung
    await new Promise((r) => setTimeout(r, 30));
    try {
      const { buatLaporanTahunan } = await import('../../utils/laporanTahunan.js');
      const { blob, namaFile, info } = await buatLaporanTahunan({
        tahun: th,
        rowsByPeriode: sumber,
        periodeUrut,
        settings,
        ringkasanFilter: filterAktif ? ringkasanFilter : '',
        tanpaKcic,
        onProgres: (x) => setProses({ tahun: th, progres: x })
      });
      unduhBlob(blob, namaFile);
      setSelesai((s) => ({ ...s, [th]: namaFile }));
      toast(`Laporan ${th} diunduh (${formatAngka(info.baris)} baris)`);
    } catch (e) {
      console.error(e);
      setGalat(`Gagal membuat laporan ${th}: ${e.message}`);
    } finally {
      setProses(null);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Data"
        title="Unduh Laporan Tahunan"
        desc="Unduh semua data per tahun dalam satu file Excel dengan format Laporan Tunggakan AMR vs Non-AMR: ringkasan per bulan, grafik, rincian, pelanggan terbesar, daftar pelanggan, rekap saldo, dan seluruh data."
      />

      {jumlahFilter > 0 && (
        <Callout tone="warning">
          Filter sedang aktif: <strong>{ringkasanFilter}</strong>.{' '}
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 6, cursor: 'pointer' }}>
            <input type="checkbox" checked={pakaiFilter} onChange={(e) => setPakaiFilter(e.target.checked)} />
            Pakai filter ini di laporan
          </label>
          {!pakaiFilter && <span className="muted"> — laporan memakai seluruh data.</span>}
        </Callout>
      )}
      <Callout tone={tanpaKcic ? 'info' : 'neutral'}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={tanpaKcic} onChange={(e) => setTanpaKcic(e.target.checked)} />
          <strong>Tanpa KCIC</strong>
        </label>{' '}
        — {tanpaKcic
          ? 'aktif: 5 IDPEL KCIC tidak ikut dihitung. File Excel diberi keterangan "TANPA KCIC" di judul, catatan, dan sheet Keterangan.'
          : 'tidak aktif: laporan memuat semua pelanggan termasuk KCIC.'}
      </Callout>
      {galat && <Callout tone="warning">{galat}</Callout>}

      <div className="grid-kpi" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        {ringkasTahun.map((t) => {
          const sedang = proses?.tahun === t.tahun;
          return (
            <Card
              key={t.tahun}
              title={`Tahun ${t.tahun}`}
              subtitle={t.P.length ? `${t.P.length} bulan data · posisi akhir ${t.bulanAkhir}` : 'Tidak ada data (cek filter)'}
              actions={selesai[t.tahun] ? <Badge tone="good"><CheckCircle2 size={13} /> Sudah diunduh</Badge> : null}
            >
              <div className="chip-row" style={{ gap: 6, marginBottom: 14 }}>
                {BULAN_SINGKAT.map((b, i) => (
                  <Badge key={b} tone={t.bulan.has(i + 1) ? 'info' : 'neutral'} title={t.bulan.has(i + 1) ? `${NAMA_BULAN[i]}: ada data` : `${NAMA_BULAN[i]}: belum ada data`}>
                    {b}
                  </Badge>
                ))}
              </div>
              <dl className="kv" style={{ gridTemplateColumns: '150px 1fr', marginBottom: 16 }}>
                <dt>Baris data</dt>
                <dd className="num">{formatAngka(t.baris)}</dd>
                <dt>Pelanggan unik</dt>
                <dd className="num">{formatAngka(t.pelanggan)}</dd>
                <dt>Saldo akhir</dt>
                <dd className="num">{formatRupiah(t.saldoAkhir)}</dd>
              </dl>
              <button className="btn btn-primary" disabled={!t.P.length || !!proses} onClick={() => unduh(t.tahun)} style={{ width: '100%', justifyContent: 'center' }}>
                {sedang ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
                {sedang ? `Menyiapkan… ${Math.round((proses.progres || 0) * 100)}%` : `Unduh Excel ${t.tahun}`}
              </button>
              {sedang && (
                <div className="progress" title="Sedang menyusun file">
                  <i style={{ width: `${Math.round((proses.progres || 0) * 100)}%` }} />
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card title="Isi file Excel" subtitle="Format mengikuti laporan Tunggakan AMR vs Non-AMR; grafik disesuaikan dengan grafik di aplikasi">
        <dl className="kv" style={{ gridTemplateColumns: '170px 1fr' }}>
          {ISI_FILE.map(([k, v]) => (
            <FragmentKV key={k} k={k} v={v} />
          ))}
        </dl>
        <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>
          <FileSpreadsheet size={14} style={{ verticalAlign: '-2px' }} /> Tabel Ringkasan & Rincian berisi rumus yang merujuk ke sheet Data, jadi angka ikut berubah bila data
          di Excel dikoreksi. Data besar (ratusan ribu baris) butuh beberapa detik sampai file selesai disiapkan.
        </p>
      </Card>
    </div>
  );
}

function FragmentKV({ k, v }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}
