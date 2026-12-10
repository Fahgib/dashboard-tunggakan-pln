import { useMemo, useState } from 'react';
import { Landmark, Banknote, Building2, FileSpreadsheet } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import RekapBarChart from '../../components/ui/RekapBarChart.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { pct } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { KOGOL_LABEL } from '../../config/settings.js';
import { rekapPer } from '../../utils/analytics.js';
import { exportKeExcel } from '../../utils/excelParser.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  INSTANSI / SATKER
//  Pelanggan KOGOL 1-3 (TNI/POLRI, instansi vertikal, pemda) ditagih
//  lewat satuan kerja, bukan diputus. Rekap per satker untuk surat tagihan.
// =====================================================================

export default function InstansiPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

const namaSatker = (r) => r.satker || `${KOGOL_LABEL[r.kogol] || 'KOGOL ' + r.kogol} (tanpa satker)`;

function Isi() {
  const { aktif, periodeAktif, bukaPelanggan } = useData();
  const [gol, setGol] = useState('semua');
  const [satker, setSatker] = useState('');

  const semua = useMemo(() => aktif.filter((r) => r.instansi), [aktif]);
  const isi = gol === 'semua' ? semua : semua.filter((r) => String(r.kogol) === gol);
  const totalRp = aktif.reduce((a, r) => a + r.rptag, 0);
  const rpInst = semua.reduce((a, r) => a + r.rptag, 0);

  const rekap = useMemo(() => {
    const rek = rekapPer(isi, namaSatker);
    const tot = rek.reduce((a, r) => a + r.rptag, 0);
    return rek.map((r) => ({ ...r, nilai: r.rptag, p: pct(r.rptag, tot) }));
  }, [isi]);

  const detail = satker ? isi.filter((r) => namaSatker(r) === satker) : isi;

  const eksporPerSatker = () => {
    const sheets = [
      {
        nama: 'Rekap Satker',
        data: rekap.map((r, i) => ({ No: i + 1, Satker: r.key, Pelanggan: r.pelanggan, Lembar: r.lembar, 'Rp Tunggakan': r.rptag, 'Rp + BK': r.total, '%': +r.p.toFixed(2) }))
      },
      ...rekap.slice(0, 40).map((r) => ({
        nama: r.key.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31),
        data: isi
          .filter((x) => namaSatker(x) === r.key)
          .map((x, i) => ({ No: i + 1, IDPEL: x.idpel, Nama: x.nama, Alamat: x.alamat, Tarif: x.tarif, Daya: x.daya, Lembar: x.lembar, 'Rp Tunggakan': x.rptag, 'Rp BK': x.rpbk }))
      }))
    ];
    exportKeExcel(`Tunggakan_Instansi_per_Satker_${periodeAktif}`, sheets);
  };

  const hitung = (k) => semua.filter((r) => String(r.kogol) === k).length;

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Instansi / Satker"
        desc="Tunggakan pelanggan instansi dikelompokkan per satuan kerja, siap dibuatkan surat tagihan."
        actions={
          <button className="btn btn-primary" onClick={eksporPerSatker}>
            <FileSpreadsheet size={16} /> Excel per satker
          </button>
        }
      />
      <div className="grid-kpi stagger">
        <KpiCard icon={Landmark} tone="violet" label="Pelanggan instansi" value={formatAngka(semua.length)} sub={`${formatPersen(pct(semua.length, aktif.length))} dari penunggak`} />
        <KpiCard icon={Banknote} label="Rupiah instansi" value={formatRupiahSingkat(rpInst)} sub={`${formatPersen(pct(rpInst, totalRp))} dari total`} />
        <KpiCard icon={Building2} label="Jumlah satker" value={formatAngka(rekapPer(semua, namaSatker).length)} sub="Satuan kerja penanggung tagihan" />
      </div>

      <RekapBarChart
        title="Tunggakan per satker (15 terbesar)"
        subtitle="Rupiah · % dari total instansi terpilih — klik batang untuk melihat pelanggannya"
        data={rekap.slice(0, 15)}
        fileName={`instansi-per-satker-${periodeAktif}`}
        colorIndex={3}
        yWidth={170}
        onPilih={setSatker}
      />

      <Card
        title={satker ? `Pelanggan ${satker}` : 'Pelanggan instansi'}
        flush
        actions={
          satker && (
            <button className="btn btn-ghost btn-sm" onClick={() => setSatker('')}>
              Semua satker
            </button>
          )
        }
      >
        <DataTable
          columns={[K.no, K.idpel, K.pelanggan, K.alamat, K.tarifDaya, K.kogol, { key: 'satker', label: 'Satker', value: namaSatker }, K.lembar, K.rptag]}
          rows={detail}
          defaultSort={{ key: 'rptag', dir: 'desc' }}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          searchKeys={['idpel', 'nama', 'alamat', 'satker']}
          exportName={`Instansi_${periodeAktif}`}
          printTitle={`Tunggakan Instansi${satker ? ` — ${satker}` : ''}`}
          printSubtitle={labelPeriode(periodeAktif)}
          toolbar={
            <Segmented
              value={gol}
              onChange={(v) => {
                setGol(v);
                setSatker('');
              }}
              options={[
                { value: 'semua', label: 'Semua', count: semua.length },
                ...['1', '2', '3'].map((k) => ({ value: k, label: KOGOL_LABEL[k], count: hitung(k) }))
              ]}
            />
          }
        />
      </Card>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Total tunggakan instansi: {formatRupiah(rpInst)}.
      </p>
    </div>
  );
}
