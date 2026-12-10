import { useEffect, useState } from 'react';
import { ClipboardCheck, Save, RotateCcw } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { STATUS_KUNJUNGAN } from '../../config/settings.js';
import { bacaLokal, tulisLokal } from '../../utils/storage.js';

const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Form hasil kunjungan lapangan. Tersimpan di browser per periode + IDPEL
 * (jenis 'kunjungan'), dan dipakai juga oleh halaman Prioritas Kunjungan & Yarling.
 */
export default function FormKunjungan({ idpel, periode }) {
  const { getStatus, setStatus } = useData();
  const toast = useToast();
  const tersimpan = getStatus('kunjungan', periode, idpel);
  const [status, setSt] = useState(tersimpan.status || '');
  const [tanggal, setTanggal] = useState(tersimpan.tanggal || hariIni());
  const [petugas, setPetugas] = useState(tersimpan.petugas || bacaLokal('pln_petugas_terakhir', ''));
  const [catatan, setCatatan] = useState(tersimpan.catatan || '');

  // ganti pelanggan -> isi ulang form
  useEffect(() => {
    const t = getStatus('kunjungan', periode, idpel);
    setSt(t.status || '');
    setTanggal(t.tanggal || hariIni());
    setPetugas(t.petugas || bacaLokal('pln_petugas_terakhir', ''));
    setCatatan(t.catatan || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idpel, periode]);

  const simpan = () => {
    setStatus('kunjungan', periode, idpel, { status, tanggal, petugas: petugas.trim(), catatan: catatan.trim() });
    if (petugas.trim()) tulisLokal('pln_petugas_terakhir', petugas.trim());
    toast('Hasil kunjungan disimpan');
  };

  const hapus = () => {
    setStatus('kunjungan', periode, idpel, { status: '', catatan: '', petugas: '', tanggal: '' });
    setSt('');
    setCatatan('');
    toast('Hasil kunjungan dihapus');
  };

  return (
    <Card title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><ClipboardCheck size={18} style={{ color: 'var(--info)' }} /> Hasil kunjungan</span>}
      subtitle={tersimpan.status ? `Tersimpan: ${STATUS_KUNJUNGAN.find((s) => s.value === tersimpan.status)?.label}${tersimpan.petugas ? ` · ${tersimpan.petugas}` : ''}${tersimpan.tanggal ? ` · ${new Date(tersimpan.tanggal).toLocaleDateString('id-ID')}` : ''}` : 'Belum ada hasil kunjungan untuk periode ini'}
    >
      <div className="grid" style={{ gap: 14 }}>
        <div className="status-chips" role="radiogroup" aria-label="Hasil kunjungan">
          {STATUS_KUNJUNGAN.filter((s) => s.value).map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={status === s.value}
              className={`status-chip ${status === s.value ? 'on' : ''}`}
              style={{ '--c': s.warna }}
              onClick={() => setSt(s.value)}
            >
              <i />
              {s.label}
            </button>
          ))}
        </div>
        <div className="grid grid-2-even" style={{ gap: 12 }}>
          <label className="field">
            <span>Tanggal kunjungan</span>
            <input className="input" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </label>
          <label className="field">
            <span>Nama petugas</span>
            <input className="input" value={petugas} onChange={(e) => setPetugas(e.target.value)} placeholder="mis. Budi" />
          </label>
        </div>
        <label className="field">
          <span>Catatan</span>
          <textarea className="input" style={{ fontFamily: 'inherit', fontSize: 14 }} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. janji bayar tanggal 25, bertemu anaknya" />
        </label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={simpan} disabled={!status}>
            <Save size={16} /> Simpan hasil
          </button>
          {tersimpan.status && (
            <button className="btn btn-ghost" onClick={hapus}>
              <RotateCcw size={16} /> Hapus hasil
            </button>
          )}
          {!status && <span className="muted" style={{ fontSize: 13 }}>Pilih salah satu hasil di atas</span>}
        </div>
      </div>
    </Card>
  );
}
