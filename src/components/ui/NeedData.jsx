import { UploadCloud } from 'lucide-react';
import { useData } from '../../context/DataContext.jsx';
import EmptyState from './EmptyState.jsx';
import Card from './Card.jsx';

/** Bungkus halaman: tampilkan ajakan unggah bila data belum ada. */
export default function NeedData({ children, minPeriode = 1, pesan }) {
  const { memuat, periodeUrut } = useData();
  if (memuat) {
    return (
      <div className="page">
        <div className="skeleton" style={{ height: 220 }} />
        <div className="grid-kpi">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 110 }} />
          ))}
        </div>
      </div>
    );
  }
  if (periodeUrut.length < minPeriode) {
    return (
      <Card>
        <EmptyState
          icon={UploadCloud}
          title={periodeUrut.length ? 'Data belum cukup' : 'Belum ada data tunggakan'}
          text={
            pesan ||
            'Unggah file Excel DETAIL DATA TUNGGAKAN per bulan. Data hanya disimpan di browser ini dan tidak dikirim ke mana pun.'
          }
          action={
            <a className="btn btn-primary" href="#/data" style={{ marginTop: 10 }}>
              <UploadCloud size={16} /> Unggah Excel
            </a>
          }
        />
      </Card>
    );
  }
  return children;
}
