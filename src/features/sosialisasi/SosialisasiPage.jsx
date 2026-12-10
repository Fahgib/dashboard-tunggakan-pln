import { useMemo, useState } from 'react';
import { Copy, MessageCircle, RotateCcw } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { mutasi } from '../../utils/analytics.js';
import { salinTeks } from '../../utils/exporter.js';
import { bacaLokal, tulisLokal } from '../../utils/storage.js';
import { formatRupiah, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  SOSIALISASI PENUNGGAK (dari aplikasi lama)
//  Pilih kelompok sasaran, atur template pesan, lalu salin / kirim per
//  pelanggan lewat WhatsApp. Kata dalam {kurung kurawal} diisi otomatis.
// =====================================================================

const TEMPLATE_AWAL = `Yth. Bapak/Ibu {nama} (IDPEL {idpel}),

Terima kasih telah menjadi pelanggan PLN. Tagihan listrik Anda bulan {bulan} sebanyak {lembar} lembar sebesar {total} belum terbayar.

Agar terhindar dari biaya keterlambatan dan pemutusan, mohon membayar sebelum tanggal 20 setiap bulan melalui PLN Mobile, bank, minimarket, atau loket resmi.

Salam,
PLN UP3 Jatinegara`;

const KELOMPOK = {
  baru: 'Baru menunggak bulan ini',
  satu: 'Tunggakan 1 lembar',
  kronis: 'Penunggak kronis',
  semua: 'Semua (non instansi)'
};

export default function SosialisasiPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { aktif, periodeAktif, periodeSebelum, rowsByPeriode, settings, bukaPelanggan } = useData();
  const toast = useToast();
  const [kelompok, setKelompok] = useState(periodeSebelum ? 'baru' : 'satu');
  const [template, setTemplate] = useState(() => bacaLokal('pln_template_sosialisasi', TEMPLATE_AWAL));

  const umum = useMemo(() => aktif.filter((r) => !r.instansi), [aktif]);
  const daftar = useMemo(() => {
    if (kelompok === 'baru') {
      if (!periodeSebelum) return [];
      const baru = new Set(mutasi(rowsByPeriode.get(periodeSebelum), rowsByPeriode.get(periodeAktif)).baru.map((r) => r.idpel));
      return umum.filter((r) => baru.has(r.idpel));
    }
    if (kelompok === 'satu') return umum.filter((r) => r.lembar === 1);
    if (kelompok === 'kronis') return umum.filter((r) => r.frek >= settings.kronisMinBulan);
    return umum;
  }, [kelompok, umum, periodeSebelum, periodeAktif, rowsByPeriode, settings.kronisMinBulan]);

  const isiPesan = (r) =>
    template
      .replaceAll('{nama}', r.nama)
      .replaceAll('{idpel}', r.idpel)
      .replaceAll('{lembar}', String(r.lembar))
      .replaceAll('{total}', formatRupiah(r.total))
      .replaceAll('{tunggakan}', formatRupiah(r.rptag))
      .replaceAll('{bulan}', labelPeriode(periodeAktif))
      .replaceAll('{alamat}', r.alamat);

  const simpanTemplate = (t) => {
    setTemplate(t);
    tulisLokal('pln_template_sosialisasi', t);
  };

  const columns = [
    K.no,
    K.idpel,
    K.pelanggan,
    K.alamat,
    K.tarifDaya,
    K.lembar,
    K.total,
    { key: 'pesan', label: 'Pesan', hidden: true, print: false, value: (r) => isiPesan(r) },
    {
      key: 'aksi',
      label: '',
      sortable: false,
      export: false,
      print: false,
      render: (r) => (
        <span style={{ display: 'inline-flex', gap: 6 }}>
          <button className="btn btn-ghost btn-sm" onClick={async () => toast((await salinTeks(isiPesan(r))) ? `Pesan untuk ${r.nama} disalin` : 'Gagal menyalin')}>
            <Copy size={14} /> Salin
          </button>
          <a className="btn btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(isiPesan(r))}`} target="_blank" rel="noreferrer">
            <MessageCircle size={14} /> WA
          </a>
        </span>
      )
    }
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Sosialisasi Penunggak"
        desc="Kirim pesan edukasi bayar tepat waktu ke pelanggan. Pilih kelompok sasaran, ubah template bila perlu, lalu salin atau kirim lewat WhatsApp."
      />
      <Card
        title="Template pesan"
        subtitle="Kata otomatis: {nama} {idpel} {lembar} {total} {tunggakan} {bulan} {alamat}"
        actions={
          <button className="btn btn-ghost btn-sm" onClick={() => simpanTemplate(TEMPLATE_AWAL)}>
            <RotateCcw size={14} /> Template awal
          </button>
        }
      >
        <div className="grid grid-2-even">
          <textarea className="input" style={{ minHeight: 220, fontFamily: 'inherit', fontSize: 14 }} value={template} onChange={(e) => simpanTemplate(e.target.value)} />
          <div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>
              Contoh hasil untuk pelanggan pertama:
            </div>
            <div className="wa-box" style={{ maxHeight: 220 }}>{daftar[0] ? isiPesan(daftar[0]) : 'Tidak ada pelanggan di kelompok ini.'}</div>
          </div>
        </div>
      </Card>
      <Card title={KELOMPOK[kelompok]} subtitle="Unduh Excel berisi kolom Pesan untuk kirim massal" flush>
        <DataTable
          columns={columns}
          rows={daftar}
          defaultSort={{ key: 'total', dir: 'desc' }}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          exportName={`Sosialisasi_${kelompok}_${periodeAktif}`}
          printTitle={`Daftar Sosialisasi — ${KELOMPOK[kelompok]}`}
          printSubtitle={labelPeriode(periodeAktif)}
          toolbar={<Segmented value={kelompok} onChange={setKelompok} options={Object.entries(KELOMPOK).map(([value, label]) => ({ value, label }))} />}
          emptyText={kelompok === 'baru' && !periodeSebelum ? 'Butuh data bulan sebelumnya untuk melihat pelanggan baru menunggak.' : 'Tidak ada data.'}
        />
      </Card>
    </div>
  );
}
