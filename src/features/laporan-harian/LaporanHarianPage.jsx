import { useMemo, useState } from 'react';
import { CalendarCheck2, Wallet, Handshake, Footprints, Copy, Zap } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { STATUS_KUNJUNGAN } from '../../config/settings.js';
import { salinTeks } from '../../utils/exporter.js';
import { bacaLokal, tulisLokal } from '../../utils/storage.js';
import { formatAngka, formatRupiah, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  LAPORAN HARIAN (pengganti "Report Harian Lunas" di aplikasi lama)
//  Rekap hasil kunjungan per tanggal: siapa yang bayar, janji bayar, dll.
//  + Update cepat: tempel banyak IDPEL yang sudah bayar sekaligus.
// =====================================================================

const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const labelStatus = (v) => STATUS_KUNJUNGAN.find((s) => s.value === v)?.label || v;
const tglIndo = (t) => (t ? new Date(`${t}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-');

export default function LaporanHarianPage() {
  return (
    <NeedData>
      <Isi />
    </NeedData>
  );
}

function Isi() {
  const { status, aktifMap, riwayatSemua: riwayat, periodeAktif, setStatus, bukaPelanggan, cocok } = useData();
  const toast = useToast();
  const [tanggal, setTanggal] = useState(hariIni());
  const [tempel, setTempel] = useState('');
  const [petugas, setPetugas] = useState(bacaLokal('pln_petugas_terakhir', ''));

  // semua hasil kunjungan di periode aktif
  const semua = useMemo(() => {
    const out = [];
    for (const [key, v] of Object.entries(status)) {
      const [jenis, periode, idpel] = key.split(':');
      if (jenis !== 'kunjungan' || periode !== periodeAktif || !v.status) continue;
      const r = aktifMap.get(idpel) || [...(riwayat.get(idpel)?.values() || [])].pop();
      if (!r || !cocok(r)) continue; // ikut filter global
      out.push({ ...r, hasil: v.status, tanggalKunjungan: v.tanggal || '', petugasKunjungan: v.petugas || '', catatan: v.catatan || '' });
    }
    return out;
  }, [status, aktifMap, riwayat, periodeAktif, cocok]);

  const hariItu = semua.filter((r) => r.tanggalKunjungan === tanggal);
  const bayar = hariItu.filter((r) => r.hasil === 'bayar');
  const janji = hariItu.filter((r) => r.hasil === 'janji');
  const rp = (a) => a.reduce((x, r) => x + r.rptag, 0);
  const bayarSemua = semua.filter((r) => r.hasil === 'bayar');

  const perPetugas = useMemo(() => {
    const m = new Map();
    hariItu.forEach((r) => {
      const k = r.petugasKunjungan || '(tanpa nama)';
      if (!m.has(k)) m.set(k, { nama: k, kunjungan: 0, bayar: 0, rp: 0 });
      const g = m.get(k);
      g.kunjungan++;
      if (r.hasil === 'bayar') {
        g.bayar++;
        g.rp += r.rptag;
      }
    });
    return [...m.values()].sort((a, b) => b.kunjungan - a.kunjungan);
  }, [hariItu]);

  const teksWa = [
    `*LAPORAN HARIAN PENAGIHAN*`,
    `*PLN UP3 Jatinegara*`,
    `Tanggal: *${tglIndo(tanggal)}*`,
    `----------------------------------------`,
    `Dikunjungi      : *${formatAngka(hariItu.length)} pelanggan*`,
    `Sudah bayar     : *${formatAngka(bayar.length)} plg · ${formatRupiah(rp(bayar))}*`,
    `Janji bayar     : ${formatAngka(janji.length)} plg · ${formatRupiah(rp(janji))}`,
    ...STATUS_KUNJUNGAN.filter((s) => s.value && !['bayar', 'janji'].includes(s.value))
      .map((s) => ({ s, n: hariItu.filter((r) => r.hasil === s.value).length }))
      .filter((x) => x.n)
      .map((x) => `${x.s.label.padEnd(16)}: ${formatAngka(x.n)} plg`),
    ``,
    perPetugas.length ? `*Per petugas*` : '',
    ...perPetugas.map((p) => `• ${p.nama}: ${p.kunjungan} kunjungan, ${p.bayar} bayar (${formatRupiah(p.rp)})`),
    ``,
    `Akumulasi bayar ${labelPeriode(periodeAktif)}: ${formatAngka(bayarSemua.length)} plg · ${formatRupiah(rp(bayarSemua))}`,
    `_Dashboard Monitoring Tunggakan UP3 Jatinegara_`
  ]
    .filter((x, i, arr) => !(x === '' && arr[i - 1] === ''))
    .join('\n');

  const updateCepat = () => {
    const ids = [...new Set(tempel.split(/[\s,;]+/).map((s) => s.replace(/\D/g, '')).filter((s) => s.length >= 6))];
    let ok = 0;
    const tidak = [];
    ids.forEach((id) => {
      if (aktifMap.has(id)) {
        setStatus('kunjungan', periodeAktif, id, { status: 'bayar', tanggal, petugas: petugas.trim(), catatan: 'Update cepat' });
        ok++;
      } else tidak.push(id);
    });
    if (petugas.trim()) tulisLokal('pln_petugas_terakhir', petugas.trim());
    toast(`${ok} pelanggan ditandai sudah bayar${tidak.length ? `, ${tidak.length} IDPEL tidak ada di ${labelPeriode(periodeAktif)}` : ''}`, tidak.length && !ok ? 'error' : 'ok');
    if (ok) setTempel(tidak.join('\n'));
  };

  const columns = [
    K.no,
    K.idpel,
    K.pelanggan,
    K.alamat,
    K.tarifDaya,
    K.lembar,
    K.rptag,
    {
      key: 'hasil',
      label: 'Hasil',
      value: (r) => labelStatus(r.hasil),
      render: (r) => <Badge tone={r.hasil === 'bayar' ? 'good' : r.hasil === 'janji' ? 'info' : r.hasil === 'menolak' ? 'danger' : 'neutral'}>{labelStatus(r.hasil)}</Badge>
    },
    { key: 'petugasKunjungan', label: 'Petugas' },
    { key: 'catatan', label: 'Catatan', render: (r) => <span className="sub" style={{ maxWidth: 220 }}>{r.catatan}</span> }
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Laporan Harian"
        desc="Rekap hasil kunjungan per tanggal: siapa yang sudah bayar, janji bayar, atau tidak ditemui. Siap disalin ke grup WhatsApp."
        actions={
          <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>Tanggal</span>
            <input className="input" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </label>
        }
      />
      <div className="grid-kpi stagger">
        <KpiCard icon={Footprints} label="Dikunjungi" value={formatAngka(hariItu.length)} sub={tglIndo(tanggal)} />
        <KpiCard icon={Wallet} tone="good" label="Sudah bayar" value={formatAngka(bayar.length)} sub={formatRupiah(rp(bayar))} />
        <KpiCard icon={Handshake} tone="warning" label="Janji bayar" value={formatAngka(janji.length)} sub={formatRupiah(rp(janji))} />
        <KpiCard icon={CalendarCheck2} tone="violet" label={`Akumulasi bayar ${labelPeriode(periodeAktif)}`} value={formatAngka(bayarSemua.length)} sub={formatRupiah(rp(bayarSemua))} />
      </div>

      <div className="grid grid-2-even">
        <Card
          title="Laporan WhatsApp"
          subtitle="Salin lalu tempel ke grup"
          actions={
            <button className="btn btn-primary btn-sm" onClick={async () => toast((await salinTeks(teksWa)) ? 'Laporan disalin' : 'Gagal menyalin')}>
              <Copy size={15} /> Salin
            </button>
          }
        >
          <div className="wa-box">{teksWa}</div>
        </Card>
        <Card title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Zap size={17} color="var(--warning)" /> Update cepat pelanggan sudah bayar</span>} subtitle="Tempel banyak IDPEL sekaligus (satu per baris). Akan ditandai Sudah bayar pada tanggal di atas.">
          <div className="grid" style={{ gap: 12 }}>
            <textarea className="input" value={tempel} onChange={(e) => setTempel(e.target.value)} placeholder={'544100039862\n544100000200'} />
            <label className="field">
              <span>Nama petugas</span>
              <input className="input" value={petugas} onChange={(e) => setPetugas(e.target.value)} placeholder="mis. Budi" />
            </label>
            <div>
              <button className="btn btn-primary" onClick={updateCepat} disabled={!tempel.trim()}>
                <Wallet size={16} /> Tandai sudah bayar
              </button>
            </div>
          </div>
        </Card>
      </div>

      <Card title={`Hasil kunjungan ${tglIndo(tanggal)}`} subtitle="Klik baris untuk membuka detail pelanggan" flush>
        <DataTable
          columns={columns}
          rows={hariItu}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          exportName={`Laporan_Harian_${tanggal}`}
          printTitle={`Laporan Harian Penagihan — ${tglIndo(tanggal)}`}
          emptyText="Belum ada hasil kunjungan pada tanggal ini. Catat hasil dari Prioritas Kunjungan, Yarling, atau panel pelanggan."
        />
      </Card>
    </div>
  );
}
