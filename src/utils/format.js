import { NAMA_BULAN, BULAN_SINGKAT } from '../config/settings.js';

const nf = new Intl.NumberFormat('id-ID');

export const formatAngka = (n) => nf.format(Math.round(Number(n) || 0));

export const formatRupiah = (n) => `Rp ${nf.format(Math.round(Number(n) || 0))}`;

// Rupiah ringkas: Rp 1,2 M / Rp 350 jt / Rp 12 rb
export function formatRupiahSingkat(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const fmt = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  if (abs >= 1e12) return `Rp ${fmt(v / 1e12)} T`;
  if (abs >= 1e9) return `Rp ${fmt(v / 1e9)} M`;
  if (abs >= 1e6) return `Rp ${fmt(v / 1e6)} jt`;
  if (abs >= 1e3) return `Rp ${fmt(v / 1e3)} rb`;
  return `Rp ${fmt(v)}`;
}

export const formatPersen = (n, digit = 1) =>
  `${(Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: digit, minimumFractionDigits: digit })}%`;

export const formatDaya = (va) => {
  const v = Number(va) || 0;
  if (v >= 1000) return `${(v / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} kVA`;
  return `${nf.format(v)} VA`;
};

// Periode "202508" -> "Agustus 2025"
export function labelPeriode(periode) {
  if (!periode) return '-';
  const th = String(periode).slice(0, 4);
  const bl = Number(String(periode).slice(4, 6));
  return `${NAMA_BULAN[bl - 1] || '?'} ${th}`;
}

export function labelPeriodeSingkat(periode) {
  if (!periode) return '-';
  const th = String(periode).slice(2, 4);
  const bl = Number(String(periode).slice(4, 6));
  return `${BULAN_SINGKAT[bl - 1] || '?'} ${th}`;
}

export function selisihPersen(baru, lama) {
  if (!lama) return baru ? 100 : 0;
  return ((baru - lama) / Math.abs(lama)) * 100;
}

export function sapaan(date = new Date()) {
  const h = date.getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function tanggalPanjang(date = new Date()) {
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function jam(date = new Date()) {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
}

export const sum = (arr, fn) => arr.reduce((a, x) => a + (Number(fn(x)) || 0), 0);
