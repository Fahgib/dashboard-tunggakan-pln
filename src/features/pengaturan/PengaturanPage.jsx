import { useState } from 'react';
import { RotateCcw, Cpu, Target, Footprints, Gem } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Callout from '../../components/ui/Callout.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { formatAngka } from '../../utils/format.js';

// =====================================================================
//  PENGATURAN — kriteria AMR, TO, yarling, Rupiah besar.
//  Disimpan di browser; nilai awal ada di src/config/settings.js
// =====================================================================

function Angka({ label, value, onChange, step = 1, min = 0, suffix, help }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input className="input" type="number" value={value} step={step} min={min} onChange={(e) => onChange(Number(e.target.value) || 0)} style={{ width: 170 }} />
        {suffix && <span className="muted">{suffix}</span>}
      </div>
      {help && <small className="muted" style={{ fontWeight: 400 }}>{help}</small>}
    </label>
  );
}

export default function PengaturanPage() {
  const { settings, setSettings, resetSettings, aktif } = useData();
  const toast = useToast();
  const [daftarAmr, setDaftarAmr] = useState((settings.amrIdpelList || []).join('\n'));

  const simpanAmr = () => {
    const ids = [...new Set(daftarAmr.split(/[\s,;]+/).map((s) => s.replace(/\D/g, '')).filter((s) => s.length >= 6))];
    setSettings({ amrIdpelList: ids });
    setDaftarAmr(ids.join('\n'));
    toast(`${formatAngka(ids.length)} IDPEL AMR disimpan`);
  };

  const jumlahAmr = aktif.filter((r) => r.amr).length;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Kriteria"
        title="Pengaturan"
        desc="Ubah batas-batas penentuan AMR, Target Operasi, Yarling, dan Rupiah besar. Semua halaman langsung menyesuaikan."
        actions={
          <button
            className="btn btn-ghost"
            onClick={() => {
              resetSettings();
              setDaftarAmr('');
              toast('Pengaturan dikembalikan ke awal');
            }}
          >
            <RotateCcw size={16} /> Kembalikan ke awal
          </button>
        }
      />

      <div className="grid grid-2-even">
        <Card title={<><Cpu size={16} style={{ verticalAlign: -2 }} /> Klasifikasi AMR</>} subtitle={`Saat ini ${formatAngka(jumlahAmr)} pelanggan di periode aktif terbaca sebagai AMR`}>
          <div className="grid" style={{ gap: 16 }}>
            <label className="field">
              <span>Kata kunci kode RBM untuk rute AMR</span>
              <input className="input" value={settings.amrRbmKeyword} onChange={(e) => setSettings({ amrRbmKeyword: e.target.value.toUpperCase() })} style={{ width: 170 }} />
              <small className="muted" style={{ fontWeight: 400 }}>
                Di data Jatinegara, rute AMR berkode <span className="mono">HAAMRT</span>. Kosongkan bila tidak dipakai.
              </small>
            </label>
            <Angka label="Atau daya minimal" value={settings.amrMinDaya} step={100} suffix="VA" onChange={(v) => setSettings({ amrMinDaya: v })} help="0 = tidak memakai batas daya" />
            <label className="field">
              <span>Atau daftar IDPEL AMR (opsional)</span>
              <textarea className="input" value={daftarAmr} onChange={(e) => setDaftarAmr(e.target.value)} placeholder="Tempel IDPEL, satu per baris atau dipisah koma" />
              <div>
                <button className="btn btn-primary btn-sm" onClick={simpanAmr}>
                  Simpan daftar ({formatAngka((settings.amrIdpelList || []).length)} tersimpan)
                </button>
              </div>
            </label>
          </div>
        </Card>

        <Card title={<><Target size={16} style={{ verticalAlign: -2 }} /> Target Operasi (TO)</>} subtitle="Menentukan siapa yang masuk daftar tindakan">
          <div className="grid" style={{ gap: 16 }}>
            <Angka label="AMR masuk TO (shunt trip) mulai" value={settings.amrToMinLembar} min={1} suffix="lembar" onChange={(v) => setSettings({ amrToMinLembar: Math.max(1, v) })} />
            <Angka label="Non AMR masuk TO (putus sementara) mulai" value={settings.toMinLembar} min={1} suffix="lembar" onChange={(v) => setSettings({ toMinLembar: Math.max(1, v) })} />
            <Angka
              label="Bongkar rampung mulai"
              value={settings.toBongkarLembar}
              min={2}
              suffix="lembar"
              onChange={(v) => setSettings({ toBongkarLembar: Math.max(settings.toMinLembar + 1, v) })}
            />
            <Angka label="Rupiah minimal TO" value={settings.toMinRp} step={50000} suffix="Rp" onChange={(v) => setSettings({ toMinRp: v })} help="0 = semua nilai" />
            <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input type="checkbox" checked={settings.toSertakanInstansi} onChange={(e) => setSettings({ toSertakanInstansi: e.target.checked })} />
              <span style={{ color: 'var(--ink)' }}>Masukkan pelanggan instansi (TNI/POLRI/pemerintah) ke TO</span>
            </label>
          </div>
        </Card>

        <Card title={<><Footprints size={16} style={{ verticalAlign: -2 }} /> Yarling</>} subtitle="Kegiatan bayar keliling di daerah yang banyak & sering menunggak">
          <div className="grid" style={{ gap: 16 }}>
            <Angka label="Lembar maksimal" value={settings.yarlingMaxLembar} min={1} suffix="lembar" onChange={(v) => setSettings({ yarlingMaxLembar: Math.max(1, v) })} help="Pelanggan umum non AMR dengan tunggakan kecil ditandai “Yarling (ikut daerah)”. Harus lebih kecil dari batas TO." />
            <Angka label="Rupiah maksimal" value={settings.yarlingMaxRp} step={100000} suffix="Rp" onChange={(v) => setSettings({ yarlingMaxRp: v })} />
            <Angka label="Daerah sasaran per bulan" value={settings.yarlingJumlahDaerah} min={1} suffix="daerah" onChange={(v) => setSettings({ yarlingJumlahDaerah: Math.max(1, Math.min(20, v)) })} />
            <Angka label="Riwayat penilaian" value={settings.yarlingJendela} min={2} suffix="bulan" onChange={(v) => setSettings({ yarlingJendela: Math.max(2, Math.min(24, v)) })} help="Daerah dinilai dari berapa bulan terakhir; pelanggan disebut sering menunggak bila muncul di ≥ separuh bulan itu" />
          </div>
        </Card>

        <Card title={<><Gem size={16} style={{ verticalAlign: -2 }} /> Prioritas kunjungan, Rupiah besar & kronis</>}>
          <div className="grid" style={{ gap: 16 }}>
            <Angka label="Prioritas Tinggi mulai skor" value={settings.prioritasTinggiMin} min={1} suffix="dari 100" onChange={(v) => setSettings({ prioritasTinggiMin: Math.max(settings.prioritasSedangMin + 1, Math.min(100, v)) })} />
            <Angka label="Prioritas Sedang mulai skor" value={settings.prioritasSedangMin} min={0} suffix="dari 100" onChange={(v) => setSettings({ prioritasSedangMin: Math.max(0, Math.min(settings.prioritasTinggiMin - 1, v)) })} help="Skor = 45% besar Rupiah + 35% jumlah lembar + 20% bulan berturut-turut" />
            <Angka label="Rupiah besar mulai" value={settings.rpBesarMin} step={1000000} suffix="Rp" onChange={(v) => setSettings({ rpBesarMin: v })} />
            <Angka label="Penunggak kronis: muncul minimal" value={settings.kronisMinBulan} min={2} suffix="bulan / tahun" onChange={(v) => setSettings({ kronisMinBulan: Math.max(2, Math.min(12, v)) })} />
          </div>
        </Card>
      </div>

      <Callout>
        Urutan penentuan tindakan per pelanggan: instansi → Tagih via satker · AMR → Shunt trip · lembar ≥ bongkar → Bongkar rampung · lembar ≥ TO →
        Putus sementara · lembar & Rupiah kecil → Yarling · sisanya → Surat / telepon. Logikanya ada di <span className="mono">src/utils/analytics.js</span>.
      </Callout>
    </div>
  );
}
