import { useCallback, useMemo, useState } from 'react';
import { Siren, Flame, AlertTriangle, CheckCircle2, Download, Lightbulb, MapPin, X } from 'lucide-react';
import NeedData from '../../components/ui/NeedData.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Segmented from '../../components/ui/Segmented.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusSelect from '../../components/ui/StatusSelect.jsx';
import { K } from '../../components/ui/kolom.jsx';
import { pct } from '../../components/ui/chartBits.jsx';
import PeringkatKecamatan from './PeringkatKecamatan.jsx';
import PetaPelanggan from './PetaPelanggan.jsx';
import { useData } from '../../context/DataContext.jsx';
import { PRIORITAS, STATUS_KUNJUNGAN, WARNA_DIKUNJUNGI } from '../../config/settings.js';
import { urutRuteTerdekat } from '../../utils/analytics.js';
import { exportKeExcel } from '../../utils/excelParser.js';
import { alamatLengkap, linkMaps } from '../../utils/lokasi.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  PRIORITAS KUNJUNGAN
//  Siapa yang perlu didatangi lebih dulu, per kecamatan/kelurahan,
//  lengkap dengan peta dan rute terdekat.
//  Skor & batas Tinggi/Sedang/Rendah: lihat Pengaturan & utils/analytics.js
// =====================================================================

export default function PrioritasKunjunganPage({ navigate }) {
  return (
    <NeedData>
      <Isi navigate={navigate} />
    </NeedData>
  );
}

function Isi({ navigate }) {
  const { aktif, periodeAktif, settings, status, bukaPelanggan } = useData();
  const [wilayah, setWilayah] = useState('');
  const [kelurahan, setKelurahan] = useState('');
  const [tingkat, setTingkat] = useState('target');
  const [urutan, setUrutan] = useState('prioritas');
  const [posisi, setPosisi] = useState(null);
  const [instansi, setInstansi] = useState(false);

  // status kunjungan (berubah hanya saat ada hasil kunjungan baru disimpan)
  const statusKunjungan = useCallback((r) => status[`kunjungan:${r.periode}:${r.idpel}`]?.status || '', [status]);

  const kandidat = useMemo(() => aktif.filter((r) => instansi || !r.instansi), [aktif, instansi]);
  const adaKecamatan = kandidat.some((r) => r.kecamatan);

  const hitung = useMemo(() => {
    const out = { tinggi: [], sedang: [], rendah: [] };
    kandidat.forEach((r) => out[r.tingkat].push(r));
    return out;
  }, [kandidat]);
  const target = [...hitung.tinggi, ...hitung.sedang];
  const sudahTarget = target.filter((r) => statusKunjungan(r));
  const rp = (arr) => arr.reduce((a, r) => a + r.rptag, 0);

  // filter wilayah
  const diWilayah = useMemo(
    () => kandidat.filter((r) => (!wilayah || r.wilayah === wilayah) && (!kelurahan || r.kelurahan === kelurahan)),
    [kandidat, wilayah, kelurahan]
  );
  const kelurahanList = useMemo(
    () => (wilayah ? [...new Set(kandidat.filter((r) => r.wilayah === wilayah && r.kelurahan).map((r) => r.kelurahan))].sort() : []),
    [kandidat, wilayah]
  );

  const tersaring = useMemo(() => {
    let x = diWilayah;
    if (tingkat === 'target') x = x.filter((r) => r.tingkat !== 'rendah');
    else if (tingkat === 'sudah') x = x.filter((r) => statusKunjungan(r));
    else if (tingkat === 'belum') x = x.filter((r) => r.tingkat !== 'rendah' && !statusKunjungan(r));
    else x = x.filter((r) => r.tingkat === tingkat);
    if (urutan === 'rute') return urutRuteTerdekat(x, posisi);
    return [...x].sort((a, b) => b.skor - a.skor || b.rptag - a.rptag);
  }, [diWilayah, tingkat, urutan, posisi, statusKunjungan]);

  const unduh = () => {
    const data = tersaring.map((r, i) => ({
      No: i + 1,
      Prioritas: PRIORITAS[r.tingkat].label,
      Skor: r.skor,
      IDPEL: r.idpel,
      Nama: r.nama,
      Alamat: alamatLengkap(r),
      Kecamatan: r.kecamatan || r.daerah,
      Kelurahan: r.kelurahan || '',
      'Tarif/Daya': `${r.tarif}/${r.daya}`,
      Lembar: r.lembar,
      'Bulan beruntun': r.beruntun,
      'Rp Tunggakan': r.rptag,
      'Rp + BK': r.total,
      ...(urutan === 'rute' ? { 'Jarak dari titik sebelumnya (km)': r.jarak === null ? '' : +r.jarak.toFixed(2) } : {}),
      'Link Google Maps': linkMaps(r),
      'Hasil kunjungan': STATUS_KUNJUNGAN.find((s) => s.value === statusKunjungan(r))?.label || '',
      Petugas: status[`kunjungan:${r.periode}:${r.idpel}`]?.petugas || '',
      Catatan: status[`kunjungan:${r.periode}:${r.idpel}`]?.catatan || ''
    }));
    exportKeExcel(`Daftar_Kunjungan_${wilayah || 'Semua'}${kelurahan ? '_' + kelurahan : ''}_${periodeAktif}`, [{ nama: 'Daftar Kunjungan', data }]);
  };

  const columns = [
    urutan === 'rute' ? { key: 'urutan', label: 'Urut', align: 'center' } : K.no,
    {
      key: 'skor',
      label: 'Prioritas',
      value: (r) => r.skor,
      printValue: (r) => `${PRIORITAS[r.tingkat].label} (${r.skor})`,
      exportValue: (r) => `${PRIORITAS[r.tingkat].label} (${r.skor})`,
      render: (r) => (
        <Badge tone={PRIORITAS[r.tingkat].tone}>
          {PRIORITAS[r.tingkat].label} · {r.skor}
        </Badge>
      )
    },
    K.idpel,
    K.pelanggan,
    { key: 'alamatLengkap', label: 'Alamat', hidden: true, value: (r) => alamatLengkap(r) },
    {
      key: 'wilayah',
      label: adaKecamatan ? 'Kec / Kel' : 'Daerah',
      render: (r) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          {r.wilayah}
          {r.kelurahan && <span className="sub">{r.kelurahan}</span>}
        </span>
      )
    },
    K.lembar,
    { ...K.beruntun, label: 'Beruntun' },
    K.rptag,
    ...(urutan === 'rute'
      ? [{ key: 'jarak', label: 'Jarak', align: 'right', value: (r) => (r.jarak === null ? 9e9 : r.jarak), render: (r) => (r.jarak === null ? '-' : `${r.jarak.toFixed(2)} km`) }]
      : []),
    {
      key: 'status',
      label: 'Hasil kunjungan',
      sortable: false,
      value: (r) => STATUS_KUNJUNGAN.find((s) => s.value === statusKunjungan(r))?.label,
      render: (r) => <StatusSelect jenis="kunjungan" row={r} options={STATUS_KUNJUNGAN} />
    },
    {
      key: 'maps',
      label: '',
      sortable: false,
      export: false,
      print: false,
      render: (r) => (
        <a className="btn btn-ghost btn-icon" href={linkMaps(r)} target="_blank" rel="noreferrer" title="Buka di Google Maps">
          <MapPin size={15} />
        </a>
      )
    }
  ];

  const fitKey = `${wilayah}|${kelurahan}|${tingkat}`;

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Periode ${labelPeriode(periodeAktif)}`}
        title="Prioritas Kunjungan"
        desc={`Siapa yang perlu didatangi lebih dulu, dikelompokkan per ${adaKecamatan ? 'kecamatan dan kelurahan' : 'daerah'}.`}
        actions={
          <button className="btn btn-yellow" onClick={unduh}>
            <Download size={16} /> Unduh Daftar Kunjungan ({formatAngka(tersaring.length)})
          </button>
        }
      />

      <div className="callout warning" style={{ alignItems: 'center' }}>
        <Lightbulb size={18} />
        <div>
          Klik {adaKecamatan ? 'kecamatan' : 'daerah'} di peringkat{adaKecamatan ? ', pilih kelurahan' : ''}, ubah urutan ke <b>Rute terdekat</b>, lalu unduh Daftar
          Kunjungan untuk petugas. Klik titik di peta atau baris tabel untuk mencatat hasil kunjungan.
        </div>
      </div>

      <div className="grid-kpi stagger">
        <KpiCard icon={Siren} tone="danger" label="Prioritas Tinggi" value={formatAngka(hitung.tinggi.length)} sub={`${formatRupiahSingkat(rp(hitung.tinggi))} · skor ≥ ${settings.prioritasTinggiMin}`} onClick={() => setTingkat('tinggi')} />
        <KpiCard icon={Flame} tone="warning" label="Prioritas Sedang" value={formatAngka(hitung.sedang.length)} sub={`skor ${settings.prioritasSedangMin}–${settings.prioritasTinggiMin - 1}`} onClick={() => setTingkat('sedang')} />
        <KpiCard icon={AlertTriangle} label="Prioritas Rendah" value={formatAngka(hitung.rendah.length)} sub={`skor < ${settings.prioritasSedangMin}, cukup dipantau`} onClick={() => setTingkat('rendah')} />
        <KpiCard
          icon={CheckCircle2}
          tone="good"
          label="Sudah dikunjungi"
          value={formatAngka(sudahTarget.length)}
          sub={`${formatPersen(pct(sudahTarget.length, target.length))} dari ${formatAngka(target.length)} target (Tinggi + Sedang)`}
          onClick={() => setTingkat('sudah')}
        />
      </div>

      <div className="grid grid-3-asym">
        <Card
          title={adaKecamatan ? 'Peringkat kecamatan' : 'Peringkat daerah'}
          subtitle={adaKecamatan ? 'Paling atas = paling banyak prioritas Tinggi. Kecamatan ditebak dari alamat. Klik untuk membuka.' : 'Daerah ditebak dari alamat.'}
          flush
        >
          <PeringkatKecamatan
            rows={kandidat}
            sudah={statusKunjungan}
            terpilih={wilayah}
            label={adaKecamatan ? 'Kecamatan' : 'Daerah'}
            onPilih={(k) => {
              setWilayah(k);
              setKelurahan('');
            }}
          />
        </Card>
        <Card
          title="Peta pelanggan"
          subtitle={`Titik dari alamat pelanggan · ${formatAngka(tersaring.filter((r) => r.lokasiPerkiraan).length)} perkiraan, ${formatAngka(tersaring.filter((r) => Number.isFinite(r.lat) && !r.lokasiPerkiraan).length)} pasti`}
          actions={
            <div className="chip-row" style={{ fontSize: 13 }}>
              {Object.values(PRIORITAS).map((p) => (
                <span key={p.label}>
                  <i className="dot" style={{ background: p.warna }} />
                  {p.label}
                </span>
              ))}
              <span>
                <i className="dot ring" style={{ borderColor: WARNA_DIKUNJUNGI }} />
                Sudah dikunjungi
              </span>
            </div>
          }
          flush
        >
          <PetaPelanggan rows={tersaring} status={statusKunjungan} onBuka={bukaPelanggan} posisi={posisi} setPosisi={setPosisi} fitKey={fitKey} navigate={navigate} />
        </Card>
      </div>

      <Card
        title={`Daftar kunjungan${wilayah ? ` — ${wilayah}` : ''}${kelurahan ? ` / ${kelurahan}` : ''}`}
        subtitle={urutan === 'rute' ? (posisi ? 'Urut rute terdekat dari lokasi Anda' : 'Urut rute terdekat (tekan "Lokasi saya" di peta agar mulai dari posisi Anda)') : 'Urut dari skor prioritas tertinggi'}
        flush
        actions={
          <>
            {wilayah && (
              <button className="btn btn-ghost btn-sm" onClick={() => { setWilayah(''); setKelurahan(''); }}>
                <X size={14} /> {wilayah}
              </button>
            )}
            <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Urutan</span>
              <select className="select" value={urutan} onChange={(e) => setUrutan(e.target.value)}>
                <option value="prioritas">Prioritas tertinggi</option>
                <option value="rute">Rute terdekat</option>
              </select>
            </label>
          </>
        }
      >
        {kelurahanList.length > 0 && (
          <div className="chip-row" style={{ padding: '0 22px 12px' }}>
            <span className="muted" style={{ fontSize: 13, alignSelf: 'center' }}>
              Kelurahan:
            </span>
            {kelurahanList.map((k) => (
              <button key={k} className={`status-chip ${kelurahan === k ? 'on' : ''}`} style={{ '--c': '#0052ff', padding: '5px 12px' }} onClick={() => setKelurahan(kelurahan === k ? '' : k)}>
                {k}
              </button>
            ))}
          </div>
        )}
        <DataTable
          key={urutan}
          columns={columns}
          rows={tersaring}
          pageSize={25}
          onRowClick={(r) => bukaPelanggan(r.idpel)}
          rowClassName={(r) => (statusKunjungan(r) ? 'done' : '')}
          searchKeys={['idpel', 'nama', 'alamat', 'kelurahan', 'kecamatan', 'daerah']}
          exportName={`Kunjungan_${periodeAktif}`}
          printTitle={`Daftar Kunjungan${wilayah ? ` — ${wilayah}` : ''}`}
          printSubtitle={labelPeriode(periodeAktif)}
          toolbar={
            <>
              <Segmented
                value={tingkat}
                onChange={setTingkat}
                options={[
                  { value: 'target', label: 'Tinggi + Sedang', count: diWilayah.filter((r) => r.tingkat !== 'rendah').length },
                  { value: 'tinggi', label: 'Tinggi', count: diWilayah.filter((r) => r.tingkat === 'tinggi').length },
                  { value: 'sedang', label: 'Sedang', count: diWilayah.filter((r) => r.tingkat === 'sedang').length },
                  { value: 'rendah', label: 'Rendah', count: diWilayah.filter((r) => r.tingkat === 'rendah').length },
                  { value: 'belum', label: 'Belum dikunjungi' },
                  { value: 'sudah', label: 'Sudah dikunjungi' }
                ]}
              />
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                <input type="checkbox" checked={instansi} onChange={(e) => setInstansi(e.target.checked)} /> Sertakan instansi
              </label>
            </>
          }
        />
      </Card>
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
        Total tunggakan di daftar ini: {formatRupiah(rp(tersaring))}. Hasil kunjungan tersimpan di browser ini dan ikut terhitung di Laporan Harian.
      </p>
    </div>
  );
}
