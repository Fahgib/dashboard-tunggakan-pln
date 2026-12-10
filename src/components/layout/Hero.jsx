import { useEffect, useState } from 'react';
import { Search, Target, Zap } from 'lucide-react';
import logo from '../../assets/logo-pln.jpeg';
import { jam, sapaan, tanggalPanjang } from '../../utils/format.js';

/**
 * Bagian pembuka dashboard (nuansa PLN: biru navy, kuning, tiang SUTT).
 * stats: [{value, label, sub, onClick}]
 */
export default function Hero({ judul, deskripsi, stats = [], onCari, onTO }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="hero">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <img src={logo} alt="PLN" style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover' }} />
          <div>
            <b style={{ display: 'block', fontSize: 16 }}>Monitoring Tunggakan</b>
            <span style={{ fontSize: 13, color: 'rgba(230,235,245,0.75)' }}>PLN UP3 Jatinegara</span>
          </div>
        </div>
        <span className="hero-chip">
          <Zap size={14} /> {sapaan(now)}, Tim UP3 Jatinegara
        </span>
        <h2>{judul}</h2>
        <p className="lead">{deskripsi}</p>
        <div className="hero-clock">
          <b>{jam(now)}</b>
          <span style={{ color: 'rgba(230,235,245,0.8)' }}>{tanggalPanjang(now)}</span>
        </div>
        <div className="hero-actions">
          <button className="btn btn-yellow" onClick={onCari}>
            <Search size={16} /> Cari pelanggan
          </button>
          <button className="btn btn-ghost-light" onClick={onTO}>
            <Target size={16} /> Buka Target Operasi
          </button>
        </div>
        <div className="hero-stats">
          {stats.map((s) => (
            <button key={s.label} className="hero-stat" onClick={s.onClick}>
              <b>{s.value}</b>
              <span>{s.label}</span>
              <small>{s.sub}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="bolt">
          <Zap size={38} fill="currentColor" />
        </div>
        <TowerArt />
      </div>
    </section>
  );
}

function Tower({ x, s = 1 }) {
  const h = 260 * s;
  const w = 70 * s;
  const y0 = 300 - h;
  return (
    <g stroke="#fff" strokeWidth={2 * s} fill="none" opacity={0.9}>
      <path d={`M${x - w / 2} 300 L${x} ${y0} L${x + w / 2} 300`} />
      <path d={`M${x - w * 0.38} ${300 - h * 0.25} L${x + w * 0.38} ${300 - h * 0.25}`} />
      <path d={`M${x - w * 0.25} ${300 - h * 0.5} L${x + w * 0.25} ${300 - h * 0.5}`} />
      <path d={`M${x - w * 0.38} ${300 - h * 0.25} L${x + w * 0.25} ${300 - h * 0.5} M${x + w * 0.38} ${300 - h * 0.25} L${x - w * 0.25} ${300 - h * 0.5}`} />
      <path d={`M${x - w * 0.5} 300 L${x + w * 0.38} ${300 - h * 0.25} M${x + w * 0.5} 300 L${x - w * 0.38} ${300 - h * 0.25}`} />
      <path d={`M${x - w * 1.2} ${y0 + h * 0.12} L${x + w * 1.2} ${y0 + h * 0.12}`} />
      <path d={`M${x - w * 0.95} ${y0 + h * 0.26} L${x + w * 0.95} ${y0 + h * 0.26}`} />
    </g>
  );
}

function TowerArt() {
  return (
    <svg viewBox="0 0 520 320" preserveAspectRatio="xMidYMax meet">
      <style>{`
        .flow { stroke-dasharray: 2 12; animation: flow 1.6s linear infinite; }
        @keyframes flow { to { stroke-dashoffset: -28; } }
      `}</style>
      {/* gedung kota */}
      {[340, 368, 395, 430, 470].map((x, i) => (
        <rect key={x} x={x} y={300 - (60 + ((i * 37) % 70))} width="24" height={60 + ((i * 37) % 70)} fill="rgba(255,255,255,0.08)" />
      ))}
      <Tower x={130} s={1} />
      <Tower x={330} s={0.72} />
      <Tower x={470} s={0.55} />
      {/* kabel & aliran listrik */}
      {[
        'M0 92 Q 26 104 46 71',
        'M0 128 Q 34 138 63 108',
        'M46 71 Q 158 150 269 135',
        'M214 71 Q 302 140 390 135',
        'M63 108 Q 170 175 282 162',
        'M196 108 Q 290 180 378 162',
        'M269 135 Q 350 185 424 174',
        'M390 135 Q 455 180 516 174',
        'M282 162 Q 360 205 433 194',
        'M378 162 Q 440 205 507 194'
      ].map((d, i) => (
        <g key={i}>
          <path d={d} stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" fill="none" />
          <path d={d} className="flow" stroke="#ffd400" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      ))}
      <line x1="0" y1="300" x2="520" y2="300" stroke="rgba(255,255,255,0.3)" />
    </svg>
  );
}
