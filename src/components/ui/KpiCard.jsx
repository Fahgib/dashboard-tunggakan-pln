import { useState } from 'react';
import { Info } from 'lucide-react';
import Delta from './Delta.jsx';

/**
 * Kartu angka utama.
 * tone: 'info' | 'good' | 'warning' | 'danger' | 'violet'
 */
export default function KpiCard({ icon: Icon, label, value, sub, delta, deltaBaik = 'down', tone = 'info', onClick, info, periode }) {
  const [tampilInfo, setTampilInfo] = useState(false);
  return (
    <div
      className={`card kpi tone-${tone} ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => onClick && (e.key === 'Enter' || e.key === ' ') && onClick()}
    >
      <div className="kpi-top">
        {Icon && (
          <span className="kpi-icon">
            <Icon size={18} />
          </span>
        )}
        <span>{label}</span>
        {info && (
          <button
            className="btn btn-ghost btn-icon"
            style={{ marginLeft: 'auto', padding: 4, border: 0 }}
            title="Penjelasan angka ini"
            aria-label="Penjelasan angka ini"
            onClick={(e) => {
              e.stopPropagation();
              setTampilInfo(!tampilInfo);
            }}
          >
            <Info size={15} />
          </button>
        )}
      </div>
      <div className="kpi-value-row">
        <div className="kpi-value num">{value}</div>
        {delta !== undefined && delta !== null && <Delta value={delta} baik={deltaBaik} />}
      </div>
      {sub && <div className="kpi-sub">{sub}</div>}
      {periode && <div className="kpi-periode">{periode}</div>}
      {info && tampilInfo && <div className="kpi-info">{info}</div>}
    </div>
  );
}
