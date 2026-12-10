import { useRef, useState } from 'react';
import { Download, Table2, BarChart3 } from 'lucide-react';
import Card from './Card.jsx';
import { unduhGrafikPng } from '../../utils/exporter.js';
import { useToast } from './Toast.jsx';
import { useData } from '../../context/DataContext.jsx';

/**
 * Kartu grafik dengan tombol "Unduh PNG" (untuk PowerPoint) dan
 * opsi tampilan tabel (aksesibel & bisa disalin).
 */
export default function ChartCard({ title, subtitle, fileName, table, actions, toolbar, children, height = 'normal' }) {
  const ref = useRef(null);
  const [mode, setMode] = useState('chart');
  const toast = useToast();
  const { ringkasanFilter } = useData();

  const unduh = async () => {
    if (mode !== 'chart') setMode('chart');
    const sub = ringkasanFilter ? `${subtitle ? `${subtitle} · ` : ''}Filter: ${ringkasanFilter}` : subtitle;
    const ok = await unduhGrafikPng(ref.current, fileName || title, title, sub);
    toast(ok ? 'Grafik diunduh sebagai PNG, siap ditempel ke PPT' : 'Grafik belum siap, coba lagi', ok ? 'ok' : 'error');
  };

  return (
    <Card
      title={title}
      subtitle={subtitle}
      actions={
        <>
          {actions}
          {table && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setMode(mode === 'chart' ? 'table' : 'chart')}
              title="Ganti tampilan grafik / tabel"
            >
              {mode === 'chart' ? <Table2 size={15} /> : <BarChart3 size={15} />}
              {mode === 'chart' ? 'Tabel' : 'Grafik'}
            </button>
          )}
          <button className="btn btn-ghost btn-sm no-print" onClick={unduh} title="Unduh grafik sebagai gambar PNG">
            <Download size={15} /> PNG
          </button>
        </>
      }
    >
      {toolbar && <div className="chart-toolbar">{toolbar}</div>}
      <div
        ref={ref}
        className={`chart-box ${height === 'tall' ? 'tall' : height === 'short' ? 'short' : ''}`}
        style={mode === 'table' ? { height: 'auto' } : typeof height === 'number' ? { height } : undefined}
      >
        {mode === 'chart' ? children : table}
      </div>
    </Card>
  );
}
