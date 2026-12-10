import { labelPeriode } from './format.js';

// =====================================================================
//  CEK KEWAJARAN DATA PER BULAN
//  File DETAIL DATA TUNGGAKAN biasanya berisi ratusan pelanggan per
//  bulan. Kalau satu bulan tiba-tiba jauh lebih banyak/sedikit
//  (mis. 49.500 vs ±600), kemungkinan besar file yang diunggah berbeda
//  isi/cakupannya (mis. data semua pelanggan, data pembayaran, atau
//  beberapa file tergabung), atau ada IDPEL dobel. Fungsi ini memberi
//  peringatan supaya angka dashboard tidak langsung dipercaya.
// =====================================================================

const median = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * @param {{periode:string, rows:object[]}[]} periodeData
 * @returns {Map<string, {baris:number, pelanggan:number, dobel:number, kali:number|null, pesan:string[]}>}
 */
export function cekKewajaranData(periodeData, batasKali = 3) {
  const info = (periodeData || []).map((p) => {
    const ids = new Set();
    for (const r of p.rows || []) ids.add(String(r.idpel));
    return { periode: p.periode, baris: p.rows?.length || 0, pelanggan: ids.size };
  });
  const out = new Map();
  for (const x of info) {
    const lain = info.filter((y) => y.periode !== x.periode && y.pelanggan > 0).map((y) => y.pelanggan);
    const med = median(lain);
    const kali = med ? x.pelanggan / med : null;
    const dobel = x.baris - x.pelanggan;
    const pesan = [];
    if (kali !== null && lain.length >= 2 && kali >= batasKali) {
      pesan.push(
        `${labelPeriode(x.periode)} berisi ${x.pelanggan.toLocaleString('id-ID')} pelanggan, ±${Math.round(kali).toLocaleString('id-ID')}× bulan lain (biasanya ±${Math.round(med).toLocaleString('id-ID')}). Kemungkinan file-nya berbeda isi/cakupan (bukan DETAIL DATA TUNGGAKAN 1 UP3 / 1 bulan).`
      );
    } else if (kali !== null && lain.length >= 2 && kali > 0 && kali <= 1 / batasKali) {
      pesan.push(
        `${labelPeriode(x.periode)} hanya berisi ${x.pelanggan.toLocaleString('id-ID')} pelanggan, jauh lebih sedikit dari bulan lain (biasanya ±${Math.round(med).toLocaleString('id-ID')}). Mungkin file-nya terpotong.`
      );
    }
    if (dobel > Math.max(5, x.baris * 0.02)) {
      pesan.push(`${labelPeriode(x.periode)} memiliki ${dobel.toLocaleString('id-ID')} baris dengan IDPEL dobel. Cek apakah file yang sama terunggah dua kali atau tergabung.`);
    }
    out.set(x.periode, { ...x, dobel, kali, median: med, pesan });
  }
  return out;
}
