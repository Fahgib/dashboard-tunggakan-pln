import { formatRupiahSingkat, formatAngka } from '../../utils/format.js';

// Potongan kecil untuk grafik Recharts agar seragam di semua halaman.

export const axisRp = (v) => formatRupiahSingkat(v).replace('Rp ', '');
export const axisAngka = (v) => formatAngka(v);

export const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fontSize: 12 }
};

/** Label persentase di dalam batang (teks putih), disembunyikan bila batang terlalu kecil */
export function PctInside({ x, y, width, height, value }) {
  if (value === undefined || value === null || !Number.isFinite(+value)) return null;
  if (height < 16 || width < 26) return null;
  return (
    <text x={x + width / 2} y={y + height / 2} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700}>
      {`${(+value).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
    </text>
  );
}

/** Label di ujung batang horizontal: "Rp 1,2 M · 34,5%" */
export function makeEndLabel(fmtValue, pctKey, data) {
  return function EndLabel({ x, y, width, height, index, value }) {
    const d = data[index];
    if (!d) return null;
    const pct = d[pctKey];
    return (
      <text x={x + width + 6} y={y + height / 2} dominantBaseline="central" fontSize={11.5} fontWeight={600} className="lbl">
        {fmtValue(value)}
        {pct !== undefined && ` · ${(+pct).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
      </text>
    );
  };
}

/** Label di atas batang vertikal: "123 · 12,3%" */
export function makeTopLabel(fmtValue, pctKey, data) {
  return function TopLabel({ x, y, width, index, value }) {
    const d = data[index];
    if (!d) return null;
    const pct = pctKey ? d[pctKey] : undefined;
    return (
      <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={11.5} fontWeight={600} className="lbl">
        {fmtValue(value)}
        {pct !== undefined && ` (${(+pct).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%)`}
      </text>
    );
  };
}

export const pct = (part, total) => (total ? (part / total) * 100 : 0);

/**
 * Cari bulan yang jauh lebih besar dari bulan lain (mis. Des 99 M vs 10–15 M),
 * yang membuat batang lain terlihat gepeng. Kembalikan item-nya atau null.
 */
export function cariLonjakan(data, key = 'total', kali = 2.5) {
  const v = data.map((d) => d[key]).filter((x) => x > 0);
  if (v.length < 3) return null;
  const urut = [...v].sort((a, b) => a - b);
  const median = urut[Math.floor((urut.length - 1) / 2)];
  const maks = urut[urut.length - 1];
  if (!median || maks < median * kali) return null;
  const d = data.find((x) => x[key] === maks);
  return { ...d, kali: maks / median };
}

/** Pilihan tampilan grafik batang bertumpuk: nilai asli atau 100% (komposisi) */
export const OPSI_TAMPILAN = [
  { value: 'nilai', label: 'Nilai' },
  { value: 'persen', label: '100%' }
];
export const axisPersen = (v) => `${v}%`;

/**
 * SKALA DIPOTONG untuk tampilan "Nilai".
 * Bulan yang melonjak (lihat cariLonjakan) digambar lebih pendek supaya
 * bulan lain tetap terbaca. Semua potongan di batang itu diperkecil
 * dengan faktor yang SAMA, jadi perbandingan AMR/Non AMR (atau KOGOL)
 * di batang itu tetap sesuai persennya. Nilai aslinya tetap ditulis di
 * atas batang dan batang diberi tanda potong (≈).
 *  keys : daftar kunci nilai, mis. ['amr','non'] -> hasil di 'v_amr','v_non'
 */
export function potongSkala(data, keys, lonjakan, totalKey = 'total') {
  const out = data.map((d) => {
    const x = { ...d, potong: false };
    for (const k of keys) x[`v_${k}`] = d[k] ?? 0;
    return x;
  });
  if (!lonjakan) return { data: out, batasY: undefined };
  const lain = data.filter((d) => d[totalKey] > 0 && d.label !== lonjakan.label).map((d) => d[totalKey]);
  const maksLain = lain.length ? Math.max(...lain) : 0;
  if (!maksLain) return { data: out, batasY: undefined };
  const tinggi = maksLain * 1.35; // batang yang dipotong sedikit lebih tinggi dari bulan lain
  for (const x of out) {
    if (x[totalKey] > tinggi) {
      const f = tinggi / x[totalKey];
      for (const k of keys) x[`v_${k}`] = (x[k] ?? 0) * f;
      x.potong = true;
    }
  }
  return { data: out, batasY: tinggi * 1.08 };
}

/**
 * Tanda potong (dua garis miring putih) di batang yang skalanya dipotong.
 * Digambar di potongan terbesar batang itu, sedikit di atas label persennya.
 */
export function makeTandaPotong(data, keys, keyIni) {
  return function TandaPotong({ x, y, width, height, index }) {
    const d = data[index];
    if (!d?.potong) return null;
    const terbesar = keys.reduce((a, k) => ((d[k] ?? 0) > (d[a] ?? 0) ? k : a), keys[0]);
    if (terbesar !== keyIni || height < 40) return null;
    const cy = y + Math.max(14, height * 0.28);
    const garis = (dy) => `M${x - 3},${cy + dy + 5} L${x + width + 3},${cy + dy - 5}`;
    return (
      <g>
        <path d={`M${x - 3},${cy + 5} L${x + width + 3},${cy - 5} L${x + width + 3},${cy + 3} L${x - 3},${cy + 13} Z`} fill="var(--surface)" />
        <path d={garis(0)} stroke="var(--muted)" strokeWidth={1.5} />
        <path d={garis(8)} stroke="var(--muted)" strokeWidth={1.5} />
      </g>
    );
  };
}
