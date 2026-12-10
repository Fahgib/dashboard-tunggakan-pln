// =====================================================================
//  LOKASI DARI ALAMAT
//  File tunggakan tidak berisi koordinat, jadi titik di peta ditebak
//  dari teks ALAMAT:
//   1. Perkiraan (langsung, tanpa internet): nama kelurahan / jalan
//      yang dikenal di alamat -> titik tengah kelurahan itu, digeser
//      sedikit per IDPEL supaya titik tidak menumpuk.
//   2. Perjelas (butuh internet, tombol di peta): alamat dicari ke
//      OpenStreetMap (Nominatim), 1 alamat per detik, hasilnya
//      disimpan di browser sehingga cukup sekali.
//  Tambah / ubah kelurahan & singkatan jalan di tabel di bawah.
// =====================================================================

/** Titik tengah kelurahan (perkiraan) di wilayah UP3 Jatinegara & sekitarnya */
export const KELURAHAN = {
  // Kec. Tebet (Jakarta Selatan)
  'TEBET BARAT': { kecamatan: 'TEBET', lat: -6.2343, lng: 106.8475 },
  'TEBET TIMUR': { kecamatan: 'TEBET', lat: -6.233, lng: 106.8545 },
  'KEBON BARU': { kecamatan: 'TEBET', lat: -6.2375, lng: 106.859 },
  'BUKIT DURI': { kecamatan: 'TEBET', lat: -6.2245, lng: 106.858 },
  MANGGARAI: { kecamatan: 'TEBET', lat: -6.2135, lng: 106.8515 },
  'MANGGARAI SELATAN': { kecamatan: 'TEBET', lat: -6.221, lng: 106.849 },
  'MENTENG DALAM': { kecamatan: 'TEBET', lat: -6.238, lng: 106.84 },
  // Kec. Matraman
  'KEBON MANGGIS': { kecamatan: 'MATRAMAN', lat: -6.2078, lng: 106.8554 },
  PALMERIAM: { kecamatan: 'MATRAMAN', lat: -6.21, lng: 106.86 },
  'PISANGAN BARU': { kecamatan: 'MATRAMAN', lat: -6.2116, lng: 106.8668 },
  'KAYU MANIS': { kecamatan: 'MATRAMAN', lat: -6.2015, lng: 106.8605 },
  'UTAN KAYU SELATAN': { kecamatan: 'MATRAMAN', lat: -6.2035, lng: 106.8674 },
  'UTAN KAYU UTARA': { kecamatan: 'MATRAMAN', lat: -6.1958, lng: 106.8668 },
  // Kec. Jatinegara
  'KAMPUNG MELAYU': { kecamatan: 'JATINEGARA', lat: -6.2205, lng: 106.862 },
  'BALI MESTER': { kecamatan: 'JATINEGARA', lat: -6.216, lng: 106.865 },
  'RAWA BUNGA': { kecamatan: 'JATINEGARA', lat: -6.2175, lng: 106.8735 },
  'BIDARA CINA': { kecamatan: 'JATINEGARA', lat: -6.232, lng: 106.8665 },
  'CIPINANG CEMPEDAK': { kecamatan: 'JATINEGARA', lat: -6.241, lng: 106.8745 },
  'CIPINANG BESAR UTARA': { kecamatan: 'JATINEGARA', lat: -6.2206, lng: 106.8784 },
  'CIPINANG BESAR SELATAN': { kecamatan: 'JATINEGARA', lat: -6.232, lng: 106.883 },
  'CIPINANG MUARA': { kecamatan: 'JATINEGARA', lat: -6.2275, lng: 106.8915 },
  // Kec. Kramat Jati
  CAWANG: { kecamatan: 'KRAMAT JATI', lat: -6.2506, lng: 106.8661 },
  CILILITAN: { kecamatan: 'KRAMAT JATI', lat: -6.2626, lng: 106.8625 },
  'KRAMAT JATI': { kecamatan: 'KRAMAT JATI', lat: -6.272, lng: 106.87 },
  'BATU AMPAR': { kecamatan: 'KRAMAT JATI', lat: -6.266, lng: 106.856 },
  'BALE KAMBANG': { kecamatan: 'KRAMAT JATI', lat: -6.283, lng: 106.856 },
  'KAMPUNG TENGAH': { kecamatan: 'KRAMAT JATI', lat: -6.28, lng: 106.866 },
  DUKUH: { kecamatan: 'KRAMAT JATI', lat: -6.295, lng: 106.874 },
  // Kec. Makasar
  'HALIM PERDANAKUSUMA': { kecamatan: 'MAKASAR', lat: -6.2658, lng: 106.8922 },
  'KEBON PALA': { kecamatan: 'MAKASAR', lat: -6.2558, lng: 106.876 },
  MAKASAR: { kecamatan: 'MAKASAR', lat: -6.2696, lng: 106.8874 },
  'CIPINANG MELAYU': { kecamatan: 'MAKASAR', lat: -6.2486, lng: 106.905 },
  'PINANG RANTI': { kecamatan: 'MAKASAR', lat: -6.29, lng: 106.886 },
  // Kec. Pulo Gadung & Duren Sawit
  CIPINANG: { kecamatan: 'PULO GADUNG', lat: -6.2063, lng: 106.8913 },
  'PISANGAN TIMUR': { kecamatan: 'PULO GADUNG', lat: -6.211, lng: 106.879 },
  RAWAMANGUN: { kecamatan: 'PULO GADUNG', lat: -6.196, lng: 106.8834 },
  'PONDOK BAMBU': { kecamatan: 'DUREN SAWIT', lat: -6.2382, lng: 106.9013 },
  KLENDER: { kecamatan: 'DUREN SAWIT', lat: -6.2185, lng: 106.9054 },
  'DUREN SAWIT': { kecamatan: 'DUREN SAWIT', lat: -6.2361, lng: 106.9153 }
};

/** Titik tengah kecamatan (dipakai bila kelurahan tidak dikenal) */
export const KECAMATAN = {
  TEBET: { lat: -6.2295, lng: 106.852 },
  MATRAMAN: { lat: -6.2055, lng: 106.862 },
  JATINEGARA: { lat: -6.226, lng: 106.874 },
  'KRAMAT JATI': { lat: -6.271, lng: 106.865 },
  MAKASAR: { lat: -6.268, lng: 106.889 },
  'PULO GADUNG': { lat: -6.195, lng: 106.89 },
  'DUREN SAWIT': { lat: -6.232, lng: 106.915 }
};

// Singkatan & nama jalan -> kelurahan. Dicek dari ATAS ke bawah (yang paling khusus dulu).
const ATURAN = [
  // --- Tebet
  [/TEBET BARAT|TEBET BRT|TBT BARAT|PROF SOEPOMO|PROF SUPOMO|SOEPOMO|SUPOMO/, 'TEBET BARAT'],
  [/TEBET TIMUR|TEBET TMR|TBT TIMUR|LAP(ANGAN)? ROOS|ROOS/, 'TEBET TIMUR'],
  [/KE?B(ON)? ?BARU|KEB BARU|ASEM BARIS|GUDANG PELURU|GD PELURU/, 'KEBON BARU'],
  [/BUKIT DURI|BUKITDURI|BU?KT? ?DU?RI|BK DURI|BKT DR|TANJAKAN BATU/, 'BUKIT DURI'],
  [/BALI ?MATRAMAN|MANGGARAI SEL(ATAN)?|MANGGARAI SLT|SAHA?RD?JO|SAHARDJO/, 'MANGGARAI SELATAN'],
  [/MENTENG|MNTNG|\bMENT\b|RASAMALA|CASABLANCA|DUKUH PATRA|PAL ?BATU|RAWA PANJ/, 'MENTENG DALAM'],
  [/MANGGARAI|MANGGARA|MAGGARAI|\bMANGG\b|\bMANG\b|\bMANGGIS (I|II|III|IV|V|\d)/, 'MANGGARAI'],
  [/\bTEBET\b|\bTBT\b/, 'TEBET TIMUR'],
  // --- Matraman
  [/KE?B(ON)? ?MANGGIS|KEBMANGGIS|KBMANGGIS|K(E)?SATRI(A)?AN|SLAMET RIYADI|BERLAND|BERLAN\b/, 'KEBON MANGGIS'],
  [/PALMERIAM|PAL MERIAM|TEGALAN|MATRAMAN RAYA|MATRAMAN DALAM/, 'PALMERIAM'],
  [/PISANGAN BARU|PISANGAN LAMA|\bPISANGAN\b/, 'PISANGAN BARU'],
  [/KAYU MANIS|KY MANIS/, 'KAYU MANIS'],
  [/UTAN KAYU UTARA|UTAN KAYU UTR/, 'UTAN KAYU UTARA'],
  [/UTAN KAYU|PRAMUKA/, 'UTAN KAYU SELATAN'],
  [/MATRAMAN|MATR\b/, 'PALMERIAM'],
  // --- Jatinegara
  [/BALI MESTER|BALIMESTER/, 'BALI MESTER'],
  [/KP\.? ?MELAYU|KAMPUNG MELAYU|KPG MELAYU|TANAH RENDAH|TN RENDAH|SYAFEI|KE?B(ON)? ?PALA|JATINEGARA BARAT|JTN BARAT|\bMELAYU\b/, 'KAMPUNG MELAYU'],
  [/BID(ARA)? ?CINA|BDR CINA|BD CINA|\bBIDA\b|LENGKONG|OTISTA|OTTO ISKANDARDINATA|OTO ISKANDAR|\bSENSUS\b|KE?B(ON)? ?SAYUR|\bRSM\b|R S M/, 'BIDARA CINA'],
  [/CIP(INANG)? ?CEMPEDAK|\bCIPC\b|CIMPDK|CIP CEMP|KE?B(ON)? ?NANAS|PANJAITAN|POLONIA/, 'CIPINANG CEMPEDAK'],
  [/CIP(INANG)? ?B(E)?S(A)?R? ?SEL|CIPBES ?SEL|CIPBESEL|CIP BSR SEL|PANCA ?WARGA|CIPINANG JAYA|CIPINANG LONTAR|CIPINANG KEBEMBEM/, 'CIPINANG BESAR SELATAN'],
  [/CIP(INANG)? ?MUARA|CIPMUARA|TAMAN CIPINANG|PS ELOK|PASAR ELOK|\bPWI\b/, 'CIPINANG MUARA'],
  [/CIP(INANG)? ?B(E)?S(A)?R? ?UT|CIPBESUT|CIBESUT|CIP BSR|PRUMPUNG|PERUMPUNG|PULO MAJA|CIPINANG PULO|CIPINANG LATIHAN|CIPINANG BALI|BEKASI TIMUR|BEKASI TMR/, 'CIPINANG BESAR UTARA'],
  [/RAWA ?BUNGA|RW BUNGA|JATI ?NEGARA TI?MU?R|JTN TI?MU?R|PEDATI|\bKOBER\b|\bJTN\b.*\bRAWA\b|\bRAWA\b$/, 'RAWA BUNGA'],
  [/JATI ?NEGARA|\bJTN\b|\bJNG\b/, 'BALI MESTER'],
  [/\bCIP(INANG)?\b|\bCIPB\b/, 'CIPINANG BESAR UTARA'],
  // --- Kramat Jati & Makasar
  [/HALIM|\bHALI\b|LANUD|MARASING|SAMSURI|TRIKORA|SUHADI|NGARBINGAN/, 'HALIM PERDANAKUSUMA'],
  [/CAWANG|DEWI SARTIKA|\bGAOK\b/, 'CAWANG'],
  [/CILILITAN/, 'CILILITAN'],
  [/KRAMAT JATI|KRAMATJATI/, 'KRAMAT JATI'],
  [/BATU AMPAR/, 'BATU AMPAR'],
  [/MAKASAR/, 'MAKASAR'],
  [/PINANG RANTI/, 'PINANG RANTI'],
  [/CIPINANG MELAYU/, 'CIPINANG MELAYU'],
  [/RAWAMANGUN|RAWA MANGUN/, 'RAWAMANGUN'],
  [/PONDOK BAMBU|PD BAMBU/, 'PONDOK BAMBU'],
  [/KLENDER/, 'KLENDER']
];

/** Rapikan teks alamat: huruf besar, titik -> spasi, pisahkan "JLKB" / "KESATRIAN9" */
export function normalisasiAlamat(alamat) {
  return ` ${String(alamat || '')} `
    .toUpperCase()
    .replace(/[.,;:()]/g, ' ')
    .replace(/\bJL(?=[A-Z])/g, 'JL ')
    .replace(/([A-Z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

const cacheKel = new Map();

/** Nama kelurahan yang ditebak dari teks alamat, atau '' */
export function tebakKelurahan(alamat) {
  const key = String(alamat || '');
  if (cacheKel.has(key)) return cacheKel.get(key);
  const s = normalisasiAlamat(key);
  let hasil = '';
  for (const [re, kel] of ATURAN) {
    if (re.test(s)) {
      hasil = kel;
      break;
    }
  }
  cacheKel.set(key, hasil);
  return hasil;
}

// angka acak tetap per IDPEL (supaya titik tidak loncat-loncat tiap dibuka)
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Geser titik tengah sedikit (maks. radiusM meter) berdasarkan IDPEL */
export function geser(lat, lng, idpel, radiusM = 260) {
  const h = hash(String(idpel));
  const sudut = ((h & 0xffff) / 0xffff) * Math.PI * 2;
  const jarak = Math.sqrt(((h >>> 16) & 0xffff) / 0xffff) * radiusM;
  const dLat = (jarak * Math.cos(sudut)) / 111320;
  const dLng = (jarak * Math.sin(sudut)) / (111320 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
}

const cariKel = (nama) => {
  const k = String(nama || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (KELURAHAN[k]) return k;
  if (k === 'HALIM PERDANA KUSUMA' || k === 'HALIM') return 'HALIM PERDANAKUSUMA';
  return '';
};

const kunciGardu = (r) => String(r.garduKode || r.gardu || '').trim();

/**
 * Indeks GARDU -> kelurahan terbanyak, dari semua bulan.
 * Pelanggan di satu gardu distribusi tinggal berdekatan, jadi alamat yang
 * tidak dikenali bisa ditebak dari tetangga se-gardu (minimal 2 pelanggan
 * dan >= 50% sepakat).
 */
export function bangunIndeksGardu(periodeData, lokasi) {
  const sudah = new Set();
  const hitung = new Map();
  for (const p of periodeData || []) {
    for (const r of p.rows || []) {
      if (sudah.has(r.idpel)) continue;
      sudah.add(r.idpel);
      const g = kunciGardu(r);
      if (!g || g === '-') continue;
      const kel = cariKel(r.kelurahan || lokasi?.get(r.idpel)?.kelurahan) || tebakKelurahan(r.alamat);
      if (!kel) continue;
      if (!hitung.has(g)) hitung.set(g, new Map());
      const m = hitung.get(g);
      m.set(kel, (m.get(kel) || 0) + 1);
    }
  }
  const out = new Map();
  for (const [g, m] of hitung) {
    let tot = 0;
    let best = '';
    let max = 0;
    for (const [k, n] of m) {
      tot += n;
      if (n > max) {
        max = n;
        best = k;
      }
    }
    if (tot >= 2 && max / tot >= 0.5) out.set(g, best);
  }
  return out;
}

/**
 * Perkiraan lokasi satu pelanggan.
 * r      : baris pelanggan (alamat, idpel, gardu)
 * known  : kelurahan/kecamatan dari file lokasi (kalau ada)
 * indeks : hasil bangunIndeksGardu (boleh kosong)
 * @returns {{lat, lng, kelurahan, kecamatan, tingkat: 'kelurahan'|'gardu'|'kecamatan'} | null}
 */
export function tebakLokasi(r, known = {}, indeks) {
  const kelFile = cariKel(known.kelurahan);
  let kel = kelFile || tebakKelurahan(r.alamat);
  let tingkat = 'kelurahan';
  if (!kel && indeks) {
    kel = indeks.get(kunciGardu(r)) || '';
    tingkat = 'gardu';
  }
  if (kel) {
    const k = KELURAHAN[kel];
    return {
      ...geser(k.lat, k.lng, r.idpel, tingkat === 'gardu' ? 350 : 260),
      kelurahan: known.kelurahan || kel,
      kecamatan: known.kecamatan || k.kecamatan,
      tingkat
    };
  }
  const kec = String(known.kecamatan || '').toUpperCase();
  if (KECAMATAN[kec]) {
    const k = KECAMATAN[kec];
    return { ...geser(k.lat, k.lng, r.idpel, 700), kelurahan: known.kelurahan || '', kecamatan: kec, tingkat: 'kecamatan' };
  }
  return null;
}

// ---------------------------------------------------------------------
//  PERJELAS: cari alamat per jalan ke OpenStreetMap (Nominatim)
// ---------------------------------------------------------------------

// kotak wilayah pencarian (barat, utara, timur, selatan) supaya hasil tidak nyasar ke kota lain
const KOTAK = '106.815,-6.175,106.965,-6.31';

/** Ambil bagian nama jalan dari alamat, buang RT/RW/NO/blok */
export function jalanDariAlamat(alamat) {
  let s = normalisasiAlamat(alamat)
    .replace(/^JL (JL )+/, 'JL ')
    .replace(/\bRT\s*\d+.*$/, '') // RT dst. biasanya di akhir
    .replace(/\bRW\s*\d+.*$/, '')
    .replace(/\bNO\s*\d*[A-Z]?\b.*$/, '')
    .replace(/\b(BLOK|BL|KAV|GG)\b.*$/, '')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\b\d+[A-Z]?\s*\/\s*\d+\b.*$/, '')
    .trim();
  s = s.replace(/^JL\b/, 'Jalan').replace(/\bGG\b/, 'Gang').replace(/\bKB\b/, 'Kebon').replace(/\bKP\b/, 'Kampung');
  s = s.replace(/\bCIP\b/, 'Cipinang').replace(/\bTMR\b/, 'Timur').replace(/\bUTR\b/, 'Utara').replace(/\bSEL\b/, 'Selatan').replace(/\bBRT\b/, 'Barat');
  return s.length > 6 ? s : '';
}

const jarakM = (a, b) => {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};

/**
 * Cari koordinat satu alamat lewat Nominatim. Mengembalikan {lat, lng, label} atau null.
 * Hasil yang terlalu jauh (> 2,5 km) dari perkiraan kelurahan dibuang supaya tidak salah tempat.
 */
export async function cariKoordinatAlamat(r, signal) {
  const jalan = jalanDariAlamat(r.alamat);
  if (!jalan) return null;
  const q = [jalan, r.kelurahan, r.kecamatan, 'Jakarta'].filter(Boolean).join(', ');
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&accept-language=id&bounded=1&viewbox=${KOTAK}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Server peta menolak (${res.status})`);
  const data = await res.json();
  const d = Array.isArray(data) ? data[0] : null;
  if (!d) return null;
  const hasil = { lat: +d.lat, lng: +d.lon, label: d.display_name || '' };
  if (!Number.isFinite(hasil.lat) || !Number.isFinite(hasil.lng)) return null;
  const kel = KELURAHAN[cariKel(r.kelurahan)];
  if (kel && jarakM(kel, hasil) > 2500) return null;
  return hasil;
}
