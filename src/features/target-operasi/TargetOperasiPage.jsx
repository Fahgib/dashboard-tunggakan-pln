import { useMemo, useState } from 'react';
import { Target, Banknote, Cpu, CheckCircle2, Settings } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Callout from '../../components/ui/Callout.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusSelect from '../../components/ui/StatusSelect.jsx';
import RekapBarChart from '../../components/ui/RekapBarChart.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { useData } from '../../context/DataContext.jsx';
import { STATUS_TO } from '../../config/settings.js';
import { daftarTO, rekapPer, rekomendasi } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode } from '../../utils/format.js';
import { pct } from '../../components/ui/chartBits.jsx';

// =====================================================================
//  TARGET OPERASI (TO)
//  Menentukan pelanggan yang perlu ditindak (shunt trip / putus / bongkar)
//  Kriteria diatur di menu Pengaturan -> lihat juga utils/analytics.js
// =====================================================================

export default function TargetOperasiPage({ navigate }) {
  return (
    <NeedData>
      <Isi navigate={navigate} />
    </NeedData>
  );
}

function Isi({ navigate }) {
  const { aktif, periodeAktif, settings, setSettings, getStatus, bukaPelanggan } = useData();
  const [jenis, setJenis] = useState('semua');
  const [rbm, setRbm] = useState('');
  const [filterStatus, setFilterStatus] = useState('semua');

  const semuaTO = useMemo(() => daftarTO(aktif, settings), [aktif, settings]);
  const totalRp = aktif.reduce((a, r) => a + r.rptag, 0);
  const rpTO = semuaTO.reduce((a, r) => a + r.rptag, 0);
  const sudah = semuaTO.filter((r) => getStatus('to', r.periode, r.idpel).status);
  const lunas = semuaTO.filter((r) => getStatus('to', r.periode, r.idpel).status === 'lunas');

  const hitung = (k) => semuaTO.filter((r) => r.tindakan.kode === k).length;
  // instansi yang akan masuk TO bila opsi "sertakan instansi" dinyalakan
  const instansiBerat = useMemo(
    () => (settings.toSertakanInstansi ? [] : daftarTO(aktif.map((r) => ({ ...r, tindakan: rekomendasi(r, { ...settings, toSertakanInstansi: true }) })), settings).filter((r) => r.instansi)),
    [aktif, settings]
  );
  const rbmList = useMemo(() => [...new Set(semuaTO.map((r) => r.rbm))].sort(), [semuaTO]);

  const rows = useMemo(
    () =>
      semuaTO.filter((r) => {
        if (jenis !== 'semua' && r.tindakan.kode !== jenis) return false;
        if (rbm && r.rbm !== rbm) return false;
        const st = getStatus('to', r.periode, r.idpel).status;
        if (filterStatus === 'belum' && st) return false;
        if (filterStatus === 'sudah' && !st) return false;
        return true;
      }),
    [semuaTO, jenis, rbm, filterStatus, getStatus]
  );

  const rekapRbm = useMemo(() => {
    const rek = rekapPer(semuaTO, (r) => r.rbm).sort((a, b) => b.pelanggan - a.pelanggan).slice(0, 12);
    return rek.map((r) => ({ ...r, nilai: r.pelanggan, p: pct(r.pelanggan, semuaTO.length) }));
  }, [semuaTO]);

  const columns = [
    K.no,
    K.skor,
    K.idpel,
    K.pelanggan,
    K.alamat,
    K.tarifDaya,
    K.rbm,
    { ...K.gardu, render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{r.gardu}</span> },
    K.lembar,
    K.beruntun,
    K.rptag,
    K.tindakan,
    {
      key: 'status',
      label: 'Status',
      sortable: false,
      value: (r) => STATUS_TO.find((s) => s.value === (getStatus('to', r.periode, r.idpel).status || ''))?.label,
      render: (r) => <StatusSelect jenis="to" row={r} options={STATUS_TO} />
    }
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Target Operasi (TO)"
        desc="Daftar pelanggan yang perlu ditindak, diurutkan dari skor prioritas tertinggi. Skor menggabungkan besar Rupiah, jumlah lembar, dan lama menunggak."
        actions={
          <button className="btn btn-ghost" onClick={() => navigate('pengaturan')}>
            <Settings size={16} /> Atur kriteria
          </button>
        }
      />

      <div className="grid-kpi stagger">
        <KpiCard icon={Target} tone="danger" label="Pelanggan TO" value={formatAngka(semuaTO.length)} sub={`${formatPersen(pct(semuaTO.length, aktif.length))} dari penunggak`} />
        <KpiCard icon={Banknote} label="Rupiah TO" value={formatRupiahSingkat(rpTO)} sub={`${formatPersen(pct(rpTO, totalRp))} dari total tunggakan`} />
        <KpiCard icon={Cpu} tone="warning" label="Shunt trip AMR" value={formatAngka(hitung('shunt'))} sub="Bisa diputus jarak jauh" />
        <KpiCard
          icon={CheckCircle2}
          tone="good"
          label="Sudah ditindak"
          value={`${formatAngka(sudah.length)} / ${formatAngka(semuaTO.length)}`}
          sub={`${formatAngka(lunas.length)} lunas · ${formatPersen(pct(sudah.length, semuaTO.length))} progres`}
        />
      </div>

      <Callout>
        <b>Kriteria TO saat ini:</b> pelanggan AMR dengan tunggakan ≥ {settings.amrToMinLembar} lembar → <b>shunt trip</b>; non AMR ≥{' '}
        {settings.toBongkarLembar} lembar → <b>bongkar rampung</b>; non AMR {settings.toMinLembar}–{settings.toBongkarLembar - 1} lembar →{' '}
        <b>putus sementara</b>
        {settings.toMinRp ? `, dengan tunggakan minimal ${formatRupiah(settings.toMinRp)}` : ''}.{' '}
        {settings.toSertakanInstansi ? 'Pelanggan instansi ikut dimasukkan.' : 'Pelanggan instansi (TNI/POLRI/pemerintah) dipisah ke menu Instansi.'}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={settings.toSertakanInstansi} onChange={(e) => setSettings({ toSertakanInstansi: e.target.checked })} />
          <span>
            Sertakan pelanggan instansi ke TO
            {!settings.toSertakanInstansi && instansiBerat.length > 0 &&
              ` (+${formatAngka(instansiBerat.length)} pelanggan, ${formatRupiahSingkat(instansiBerat.reduce((a, r) => a + r.rptag, 0))})`}
          </span>
        </label>
      </Callout>

      <Card
        title="Daftar Target Operasi"
        subtitle="Klik baris untuk melihat riwayat pelanggan. Status tersimpan otomatis."
        flush
      >
        <DataTable
          columns={columns}
          rows={rows}
          defaultSort={{ key: 'skor', dir: 'desc' }}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          rowClassName={(r) => (getStatus('to', r.periode, r.idpel).status === 'lunas' ? 'done' : '')}
          exportName={`Target_Operasi_${periodeAktif}`}
          printTitle={`Daftar Target Operasi — ${labelPeriode(periodeAktif)}`}
          printSubtitle={rbm ? `RBM ${rbm}` : 'Semua RBM'}
          searchKeys={['idpel', 'nama', 'alamat', 'gardu', 'rbm']}
          toolbar={
            <>
              <Segmented
                value={jenis}
                onChange={setJenis}
                options={[
                  { value: 'semua', label: 'Semua', count: semuaTO.length },
                  { value: 'shunt', label: 'Shunt trip', count: hitung('shunt') },
                  { value: 'br', label: 'Bongkar', count: hitung('br') },
                  { value: 'ps', label: 'Putus smt', count: hitung('ps') }
                ]}
              />
              <select className="select" value={rbm} onChange={(e) => setRbm(e.target.value)} aria-label="Filter RBM">
                <option value="">Semua RBM</option>
                {rbmList.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
              <select className="select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label="Filter status">
                <option value="semua">Semua status</option>
                <option value="belum">Belum ditindak</option>
                <option value="sudah">Sudah ditindak</option>
              </select>
            </>
          }
        />
      </Card>

      <RekapBarChart
        title="Sebaran TO per rute (RBM)"
        subtitle="Jumlah pelanggan TO per RBM · % dari seluruh TO — klik batang untuk menyaring tabel"
        data={rekapRbm}
        jenis="angka"
        fileName={`to-per-rbm-${periodeAktif}`}
        colorIndex={4}
        yWidth={80}
        onPilih={(k) => {
          setRbm(k);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
