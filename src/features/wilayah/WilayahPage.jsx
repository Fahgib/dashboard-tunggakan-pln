import { useMemo, useState } from 'react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import RekapBarChart from '../../components/ui/RekapBarChart.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { pct } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { rekapPer } from '../../utils/analytics.js';
import { formatAngka, formatRupiah, labelPeriode } from '../../utils/format.js';
import { kategoriDaya } from '../../utils/filter.js';

// =====================================================================
//  WILAYAH & GARDU
//  Rekap tunggakan per rute baca meter (RBM), gardu distribusi, dan
//  daerah (ditebak dari alamat). Membantu menyusun rute lapangan.
// =====================================================================

const DIMENSI = {
  kec: { label: 'Kecamatan', fn: (r) => r.wilayah }, // kalau belum ada data lokasi = daerah dari alamat
  rbm: { label: 'Rute RBM', fn: (r) => r.rbm },
  gardu: { label: 'Gardu', fn: (r) => r.gardu },
  daerah: { label: 'Daerah', fn: (r) => r.daerah },
  tarif: { label: 'Tarif', fn: (r) => r.tarif },
  daya: { label: 'Kategori daya', fn: (r) => kategoriDaya(r.daya) }
};

export default function WilayahPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { aktif, periodeAktif, bukaPelanggan } = useData();
  const [dim, setDim] = useState('kec');
  const [metrik, setMetrik] = useState('rp');
  const [pilih, setPilih] = useState('');
  const D = DIMENSI[dim];

  const rekap = useMemo(() => {
    const rek = rekapPer(aktif, D.fn);
    const tot = metrik === 'rp' ? rek.reduce((a, r) => a + r.rptag, 0) : rek.reduce((a, r) => a + r.pelanggan, 0);
    return rek
      .map((r) => ({ ...r, nilai: metrik === 'rp' ? r.rptag : r.pelanggan, p: pct(metrik === 'rp' ? r.rptag : r.pelanggan, tot) }))
      .sort((a, b) => b.nilai - a.nilai);
  }, [aktif, D, metrik]);

  const detail = pilih ? aktif.filter((r) => D.fn(r) === pilih) : [];

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Wilayah & Gardu"
        desc="Lihat di rute, gardu, atau daerah mana tunggakan paling menumpuk, lalu klik untuk melihat daftar pelanggannya."
        actions={
          <>
            <Segmented
              value={dim}
              onChange={(v) => {
                setDim(v);
                setPilih('');
              }}
              options={Object.entries(DIMENSI).map(([value, d]) => ({ value, label: d.label }))}
            />
            <Segmented
              value={metrik}
              onChange={setMetrik}
              options={[
                { value: 'rp', label: 'Rupiah' },
                { value: 'plg', label: 'Pelanggan' }
              ]}
            />
          </>
        }
      />

      <div className="grid grid-2-even">
        <RekapBarChart
          title={`15 ${D.label.toLowerCase()} teratas`}
          subtitle={`${metrik === 'rp' ? 'Rupiah tunggakan' : 'Jumlah pelanggan'} · % dari total — klik batang untuk rincian`}
          data={rekap.slice(0, 15)}
          jenis={metrik === 'rp' ? 'rp' : 'angka'}
          fileName={`tunggakan-per-${dim}-${periodeAktif}`}
          yWidth={['gardu', 'daerah', 'kec', 'daya'].includes(dim) ? 150 : 80}
          colorIndex={dim === 'rbm' ? 0 : dim === 'gardu' ? 2 : dim === 'daerah' ? 3 : 1}
          onPilih={setPilih}
        />
        <Card title={`Rekap per ${D.label.toLowerCase()}`} subtitle="Klik baris untuk rincian pelanggan" flush>
          <DataTable
            columns={[
              { key: 'key', label: D.label },
              { key: 'pelanggan', label: 'Plg', align: 'right', render: (r) => formatAngka(r.pelanggan) },
              { key: 'amr', label: 'AMR', align: 'right', render: (r) => formatAngka(r.amr) },
              { key: 'lembar', label: 'Lembar', align: 'right', render: (r) => formatAngka(r.lembar) },
              { key: 'rptag', label: 'Rupiah', align: 'right', render: (r) => formatRupiah(r.rptag) },
              { key: 'p', label: '%', align: 'right', value: (r) => +r.p.toFixed(2), render: (r) => `${r.p.toFixed(1)}%` }
            ]}
            rows={rekap}
            searchKeys={['key']}
            searchPlaceholder={`Cari ${D.label.toLowerCase()}…`}
            defaultSort={{ key: 'rptag', dir: 'desc' }}
            onRowClick={(r) => setPilih(r.key)}
            pageSize={10}
            exportName={`Rekap_per_${dim}_${periodeAktif}`}
          />
        </Card>
      </div>

      {pilih && (
        <Card
          title={`Pelanggan di ${D.label} ${pilih}`}
          subtitle={`${formatAngka(detail.length)} pelanggan · ${formatRupiah(detail.reduce((a, r) => a + r.rptag, 0))}`}
          flush
          actions={
            <button className="btn btn-ghost btn-sm" onClick={() => setPilih('')}>
              Tutup
            </button>
          }
        >
          <DataTable
            columns={[K.no, K.idpel, K.pelanggan, K.alamat, K.tarifDaya, K.rbm, K.gardu, K.lembar, K.rptag, K.tindakan]}
            rows={detail}
            defaultSort={{ key: 'rptag', dir: 'desc' }}
            onRowClick={(r) => bukaPelanggan(r.idpel)}
            exportName={`Pelanggan_${dim}_${pilih}_${periodeAktif}`}
            printTitle={`Pelanggan ${D.label} ${pilih}`}
            printSubtitle={labelPeriode(periodeAktif)}
          />
        </Card>
      )}
    </div>
  );
}
