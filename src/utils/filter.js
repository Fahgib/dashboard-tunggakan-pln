import { KOGOL_LABEL } from '../config/settings.js';
import { formatRupiahSingkat } from './format.js';

// =====================================================================
//  FILTER GLOBAL — berlaku di semua halaman (dashboard, TO, yarling, …)
//  Kosong = tidak menyaring. Disimpan di browser supaya tetap saat pindah menu.
// =====================================================================

export const FILTER_KOSONG = {
  jenis: 'semua', // 'semua' | 'amr' | 'nonamr'
  kogol: [], // [0,1,2,3]
  tarif: [], // ['R1', 'B2', …]
  daya: [], // kategori daya (lihat KATEGORI_DAYA)
  wilayah: [], // kecamatan (atau daerah dari alamat bila belum ada file lokasi)
  kelurahan: [],
  rbm: [],
  gardu: [],
  rpMin: '',
  rpMax: '',
  lembarMin: '',
  lembarMax: ''
};

// kelompok daya seperti di aplikasi lama (halaman Pelanggan & Daya)
export const KATEGORI_DAYA = ['≤ 900 VA', '1.300–2.200 VA', '3.500–6.600 VA', '7,7–33 kVA', '41,5–197 kVA', '> 197 kVA'];
export function kategoriDaya(va) {
  if (va <= 900) return KATEGORI_DAYA[0];
  if (va <= 2200) return KATEGORI_DAYA[1];
  if (va <= 6600) return KATEGORI_DAYA[2];
  if (va <= 33000) return KATEGORI_DAYA[3];
  if (va <= 197000) return KATEGORI_DAYA[4];
  return KATEGORI_DAYA[5];
}

const angka = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(+v) ? null : +v);

/** Berapa bagian filter yang sedang dipakai */
export function jumlahFilter(f) {
  if (!f) return 0;
  let n = 0;
  if (f.jenis && f.jenis !== 'semua') n++;
  for (const k of ['kogol', 'tarif', 'daya', 'wilayah', 'kelurahan', 'rbm', 'gardu']) if (f[k]?.length) n++;
  if (angka(f.rpMin) !== null || angka(f.rpMax) !== null) n++;
  if (angka(f.lembarMin) !== null || angka(f.lembarMax) !== null) n++;
  return n;
}

/** Fungsi pencocok baris; null bila tidak ada filter (semua lolos) */
export function buatPencocok(f) {
  if (!jumlahFilter(f)) return null;
  const set = (a) => (a?.length ? new Set(a.map(String)) : null);
  const kogol = set(f.kogol);
  const tarif = set(f.tarif);
  const daya = set(f.daya);
  const wilayah = set(f.wilayah);
  const kel = set(f.kelurahan);
  const rbm = set(f.rbm);
  const gardu = set(f.gardu);
  const rpMin = angka(f.rpMin);
  const rpMax = angka(f.rpMax);
  const lbMin = angka(f.lembarMin);
  const lbMax = angka(f.lembarMax);
  return (r) => {
    if (f.jenis === 'amr' && !r.amr) return false;
    if (f.jenis === 'nonamr' && r.amr) return false;
    if (kogol && !kogol.has(String(r.kogol ?? 0))) return false;
    if (tarif && !tarif.has(r.tarif)) return false;
    if (daya && !daya.has(kategoriDaya(r.daya))) return false;
    if (wilayah && !wilayah.has(r.wilayah || 'LAINNYA')) return false;
    if (kel && !kel.has(r.kelurahan || '-')) return false;
    if (rbm && !rbm.has(r.rbm)) return false;
    if (gardu && !gardu.has(r.gardu)) return false;
    if (rpMin !== null && r.rptag < rpMin) return false;
    if (rpMax !== null && r.rptag > rpMax) return false;
    if (lbMin !== null && r.lembar < lbMin) return false;
    if (lbMax !== null && r.lembar > lbMax) return false;
    return true;
  };
}

const daftar = (arr, max = 3) => (arr.length <= max ? arr.join(', ') : `${arr.slice(0, max).join(', ')} +${arr.length - max}`);

/** Potongan teks untuk chip & judul ekspor, mis. ["AMR", "KOGOL 1, 2", "Tarif R1"] */
export function potonganFilter(f) {
  if (!f) return [];
  const out = [];
  if (f.jenis === 'amr') out.push({ key: 'jenis', teks: 'AMR' });
  if (f.jenis === 'nonamr') out.push({ key: 'jenis', teks: 'Non AMR' });
  if (f.kogol?.length) out.push({ key: 'kogol', teks: `KOGOL ${daftar([...f.kogol].sort().map((k) => (f.kogol.length === 1 ? `${k} (${KOGOL_LABEL[k] ?? ''})` : k)))}` });
  if (f.tarif?.length) out.push({ key: 'tarif', teks: `Tarif ${daftar(f.tarif)}` });
  if (f.daya?.length) out.push({ key: 'daya', teks: `Daya ${daftar(f.daya, 2)}` });
  if (f.wilayah?.length) out.push({ key: 'wilayah', teks: `Wilayah ${daftar(f.wilayah, 2)}` });
  if (f.kelurahan?.length) out.push({ key: 'kelurahan', teks: `Kel. ${daftar(f.kelurahan, 2)}` });
  if (f.rbm?.length) out.push({ key: 'rbm', teks: `RBM ${daftar(f.rbm)}` });
  if (f.gardu?.length) out.push({ key: 'gardu', teks: `Gardu ${daftar(f.gardu, 2)}` });
  const rpMin = angka(f.rpMin);
  const rpMax = angka(f.rpMax);
  if (rpMin !== null || rpMax !== null) {
    out.push({
      key: 'rp',
      teks: rpMin !== null && rpMax !== null ? `Rp ${formatRupiahSingkat(rpMin).replace('Rp ', '')}–${formatRupiahSingkat(rpMax).replace('Rp ', '')}` : rpMin !== null ? `≥ ${formatRupiahSingkat(rpMin)}` : `≤ ${formatRupiahSingkat(rpMax)}`
    });
  }
  const lbMin = angka(f.lembarMin);
  const lbMax = angka(f.lembarMax);
  if (lbMin !== null || lbMax !== null) {
    out.push({
      key: 'lembar',
      teks: lbMin !== null && lbMax !== null ? (lbMin === lbMax ? `${lbMin} lembar` : `${lbMin}–${lbMax} lembar`) : lbMin !== null ? `≥ ${lbMin} lembar` : `≤ ${lbMax} lembar`
    });
  }
  return out;
}

/** Hapus satu bagian filter (dipakai tombol x di chip) */
export function hapusBagian(f, key) {
  if (key === 'rp') return { ...f, rpMin: '', rpMax: '' };
  if (key === 'lembar') return { ...f, lembarMin: '', lembarMax: '' };
  return { ...f, [key]: FILTER_KOSONG[key] };
}
