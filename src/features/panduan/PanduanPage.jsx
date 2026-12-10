import { Keyboard, ShieldCheck, PlayCircle } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import { LANGKAH, ISTILAH } from './langkah.js';

// =====================================================================
//  PANDUAN — cara memakai aplikasi untuk pegawai, langkah demi langkah.
// =====================================================================

export default function PanduanPage({ navigate }) {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Bantuan"
        title="Panduan Pemakaian"
        desc="Lima langkah kerja harian. Klik tombol di tiap langkah untuk langsung menuju halamannya."
        actions={
          <button className="btn btn-primary" onClick={() => window.dispatchEvent(new Event('buka-tur'))}>
            <PlayCircle size={16} /> Putar tur singkat
          </button>
        }
      />
      <div className="grid" style={{ gap: 14 }}>
        {LANGKAH.map((l, i) => (
          <div key={l.judul} className="card langkah">
            <div className="langkah-no">{i + 1}</div>
            <l.icon size={26} style={{ color: 'var(--info)', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>{l.judul}</h3>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>
                {l.isi}
              </p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate(l.ke)}>
              {l.tombol}
            </button>
          </div>
        ))}
      </div>
      <div className="grid grid-2-even">
        <Card title="Arti istilah">
          <dl className="kv" style={{ gridTemplateColumns: '170px 1fr' }}>
            {ISTILAH.map(([k, v]) => (
              <>
                <dt key={k + 't'}>
                  <b style={{ color: 'var(--ink)' }}>{k}</b>
                </dt>
                <dd key={k + 'd'} style={{ fontWeight: 400 }}>
                  {v}
                </dd>
              </>
            ))}
          </dl>
        </Card>
        <div className="grid" style={{ gap: 20, alignContent: 'start' }}>
          <Card title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Keyboard size={17} /> Jalan pintas</span>}>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontSize: 14 }}>
              <li>
                Tekan <kbd>/</kbd> atau <kbd>Ctrl</kbd>+<kbd>K</kbd> untuk mencari pelanggan dari halaman mana pun.
              </li>
              <li>Klik kartu angka untuk langsung menyaring daftar.</li>
              <li>Klik batang grafik untuk melihat rincian (di halaman TO, Instansi, Wilayah, Kronis).</li>
              <li>Tombol Excel / Cetak ada di atas setiap tabel. Cetak bisa disimpan sebagai PDF.</li>
              <li>Tombol ikon bulan/matahari di kanan atas untuk tema gelap/terang.</li>
            </ul>
          </Card>
          <Card title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={17} /> Data & keamanan</span>}>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontSize: 14 }}>
              <li>Data Excel dan hasil kunjungan hanya disimpan di browser komputer ini, tidak dikirim ke internet.</li>
              <li>Pindah komputer: Kelola Data → Cadangan, lalu Pulihkan di komputer lain.</li>
              <li>Menghapus riwayat/cache browser akan menghapus data. Buat cadangan secara berkala.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
