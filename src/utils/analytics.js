import { DAERAH_RULES } from '../config/settings.js';
import { tebakLokasi } from './geoAlamat.js';

// =====================================================================
//  LOGIKA ANALISIS
//  Semua perhitungan (TO, yarling, rupiah besar, mutasi, perbandingan)
//  ada di file ini supaya mudah dicek & diubah.
// =====================================================================

export function deteksiDaerah(alamat) {
  const s = String(alamat || '').toUpperCase();
  for (const rule of DAERAH_RULES) if (rule.regex.test(s)) return rule.nama;
  return 'LAINNYA';
}

export function isAmr(row, settings) {
  const kw = String(settings.amrRbmKeyword || '').trim().toUpperCase();
  if (kw && String(row.rbm).toUpperCase().includes(kw)) return true;
  if (settings.amrMinDaya && row.daya >= settings.amrMinDaya) return true;
  return settings.amrIdpelSet?.has(row.idpel) || false;
}

/**
 * Tambah kolom turunan ke tiap baris (dipanggil sekali saat data dimuat).
 * lokasi: Map idpel -> {lat, lng, kelurahan, kecamatan, kota, kddk} dari file lokasi (opsional)
 */
export function enrichRows(rows, periode, settings, lokasi, indeksGardu) {
  const tahun = +String(periode).slice(0, 4);
  const bulan = +String(periode).slice(4, 6);
  return rows.map((r) => {
    const lok = lokasi?.get(r.idpel) || {};
    const daerah = deteksiDaerah(r.alamat);
    let lat = r.lat ?? lok.lat;
    let lng = r.lng ?? lok.lng;
    let kelurahan = r.kelurahan || lok.kelurahan || '';
    let kecamatan = r.kecamatan || lok.kecamatan || '';
    // sumber titik: 'file' (file lokasi), 'alamat' (dicari dari alamat lewat internet), 'perkiraan' (ditebak dari alamat/gardu)
    let sumberLokasi = Number.isFinite(lat) && Number.isFinite(lng) ? (lok.sumber === 'alamat' ? 'alamat' : 'file') : '';
    let tingkatLokasi = '';
    if (!sumberLokasi || !kecamatan) {
      const t = tebakLokasi(r, { kelurahan, kecamatan }, indeksGardu);
      if (t) {
        if (!kelurahan) kelurahan = t.kelurahan;
        if (!kecamatan) kecamatan = t.kecamatan;
        if (!sumberLokasi) {
          lat = t.lat;
          lng = t.lng;
          sumberLokasi = 'perkiraan';
          tingkatLokasi = t.tingkat;
        }
      }
    }
    return {
      ...lok,
      ...r,
      lat,
      lng,
      kelurahan,
      kecamatan,
      sumberLokasi,
      tingkatLokasi,
      lokasiPerkiraan: sumberLokasi === 'perkiraan',
      periode,
      tahun,
      bulan,
      amr: isAmr(r, settings),
      instansi: r.kogol !== 0,
      daerah,
      // wilayah kunjungan: kecamatan (dari file lokasi atau ditebak dari alamat), kalau tidak ada: daerah dari alamat
      wilayah: kecamatan || daerah,
      total: r.rptag + r.rpbk
    };
  });
}

export function groupBy(arr, keyFn) {
  const m = new Map();
  for (const x of arr) {
    const k = keyFn(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}

export function ringkas(rows) {
  const r = {
    pelanggan: 0, rptag: 0, rpbk: 0, total: 0, lembar: 0,
    amr: 0, rpAmr: 0, nonAmr: 0, rpNonAmr: 0, instansi: 0, rpInstansi: 0
  };
  // jumlah pelanggan dihitung dari IDPEL unik (kalau ada baris dobel, tidak dihitung dua kali)
  const ids = new Set();
  const idAmr = new Set();
  const idNon = new Set();
  const idInst = new Set();
  for (const x of rows) {
    ids.add(x.idpel);
    r.rptag += x.rptag;
    r.rpbk += x.rpbk;
    r.total += x.total;
    r.lembar += x.lembar;
    if (x.amr) { idAmr.add(x.idpel); r.rpAmr += x.rptag; } else { idNon.add(x.idpel); r.rpNonAmr += x.rptag; }
    if (x.instansi) { idInst.add(x.idpel); r.rpInstansi += x.rptag; }
  }
  r.pelanggan = ids.size;
  r.amr = idAmr.size;
  r.nonAmr = idNon.size;
  r.instansi = idInst.size;
  return r;
}

/** Rekap per kunci (tarif, RBM, gardu, daerah, ...) diurutkan dari Rp terbesar. */
export function rekapPer(rows, keyFn) {
  const out = [];
  for (const [key, items] of groupBy(rows, keyFn)) {
    const s = ringkas(items);
    out.push({ key, ...s, rataRp: s.pelanggan ? s.rptag / s.pelanggan : 0 });
  }
  return out.sort((a, b) => b.rptag - a.rptag);
}

// ------------------- Riwayat & berapa bulan berturut-turut -------------------

/** idpel -> Map(periode -> row) dari seluruh periode */
export function bangunRiwayat(rowsByPeriode) {
  const m = new Map();
  for (const [periode, rows] of rowsByPeriode) {
    for (const r of rows) {
      if (!m.has(r.idpel)) m.set(r.idpel, new Map());
      m.get(r.idpel).set(periode, r);
    }
  }
  return m;
}

/** Berapa periode berurutan (yang tersedia) pelanggan muncul, berakhir di `periode`. */
export function hitungBeruntun(idpel, periode, riwayat, periodeUrut) {
  const h = riwayat.get(idpel);
  if (!h) return 0;
  let idx = periodeUrut.indexOf(periode);
  let n = 0;
  while (idx >= 0 && h.has(periodeUrut[idx])) {
    n++;
    idx--;
  }
  return n;
}

// ------------------- Rekomendasi tindakan lapangan -------------------

export const TINDAKAN = {
  shunt: { kode: 'shunt', label: 'Shunt trip AMR', tone: 'danger' },
  br: { kode: 'br', label: 'Bongkar rampung', tone: 'danger' },
  ps: { kode: 'ps', label: 'Putus sementara', tone: 'warning' },
  yarling: { kode: 'yarling', label: 'Yarling (ikut daerah)', tone: 'info' },
  peringatan: { kode: 'peringatan', label: 'Surat / telepon', tone: 'neutral' },
  instansi: { kode: 'instansi', label: 'Tagih via satker', tone: 'violet' }
};

export function rekomendasi(r, s) {
  if (r.instansi && !s.toSertakanInstansi) return TINDAKAN.instansi;
  if (r.amr) return r.lembar >= s.amrToMinLembar ? TINDAKAN.shunt : TINDAKAN.peringatan;
  if (r.lembar >= s.toBongkarLembar) return TINDAKAN.br;
  if (r.lembar >= s.toMinLembar) return TINDAKAN.ps;
  if (r.lembar <= s.yarlingMaxLembar && r.rptag <= s.yarlingMaxRp) return TINDAKAN.yarling;
  return TINDAKAN.peringatan;
}

/** Skor prioritas 0-100: besar Rupiah (45), jumlah lembar (35), lama menunggak (20). */
export function hitungSkor(r, persentilRp, beruntun) {
  return Math.round(45 * persentilRp + 35 * Math.min(r.lembar / 6, 1) + 20 * Math.min(beruntun / 6, 1));
}

export function tingkatPrioritas(skor, s) {
  if (skor >= s.prioritasTinggiMin) return 'tinggi';
  if (skor >= s.prioritasSedangMin) return 'sedang';
  return 'rendah';
}

/** Lengkapi baris periode aktif dengan rekomendasi, skor, beruntun, prioritas kunjungan. */
export function analisisPeriode(rows, periode, riwayat, periodeUrut, settings) {
  const urutRp = rows.map((r) => r.rptag).sort((a, b) => a - b);
  const n = urutRp.length || 1;
  const persentil = (v) => {
    let lo = 0, hi = urutRp.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (urutRp[mid] <= v) lo = mid + 1; else hi = mid;
    }
    return lo / n;
  };
  const tahun = String(periode).slice(0, 4);
  const periodeTahun = periodeUrut.filter((p) => p.startsWith(tahun) && p <= periode);
  return rows.map((r) => {
    const beruntun = hitungBeruntun(r.idpel, periode, riwayat, periodeUrut);
    const tindakan = rekomendasi(r, settings);
    const skor = hitungSkor(r, persentil(r.rptag), beruntun);
    const h = riwayat.get(r.idpel);
    const frek = h ? periodeTahun.filter((p) => h.has(p)).length : 1;
    return { ...r, beruntun, tindakan, skor, tingkat: tingkatPrioritas(skor, settings), frek, bulanData: periodeTahun.length };
  });
}

export function daftarTO(rowsAnalisis, settings) {
  return rowsAnalisis
    .filter((r) => ['shunt', 'br', 'ps'].includes(r.tindakan.kode) && r.rptag >= (settings.toMinRp || 0))
    .sort((a, b) => b.skor - a.skor || b.rptag - a.rptag);
}

export function daftarYarling(rowsAnalisis) {
  return rowsAnalisis
    .filter((r) => r.tindakan.kode === 'yarling')
    .sort((a, b) => a.rbm.localeCompare(b.rbm) || a.gardu.localeCompare(b.gardu) || a.alamat.localeCompare(b.alamat));
}

// ------------------- YARLING PER DAERAH -------------------
//  Yarling = kegiatan bayar keliling di SATU DAERAH (kecamatan / kelurahan /
//  RBM / gardu) yang banyak & sering menunggak, dijadwalkan bulan depan
//  untuk menaikkan daya bayar daerah itu. BUKAN petugas mendatangi
//  pelanggan satu per satu.

export const LEVEL_DAERAH = {
  kecamatan: { label: 'Kecamatan', ambil: (r) => r.wilayah || 'Tidak diketahui' },
  kelurahan: { label: 'Kelurahan', ambil: (r) => r.kelurahan || 'Tidak diketahui' },
  rbm: { label: 'RBM (rute baca meter)', ambil: (r) => r.rbm || '-' },
  gardu: { label: 'Gardu', ambil: (r) => r.gardu || '-' }
};

/**
 * Peringkat daerah untuk yarling.
 * @param {Map<string, object[]>} rowsByPeriode  data per bulan (sudah tersaring filter global)
 * @param {string[]} periodeUrut
 * @param {string} periodeAktif                  bulan acuan (posisi terakhir)
 * @param {{level?:string, jendela?:number, hanyaUmumNonAmr?:boolean}} opsi
 * Skor 0–100 = 45% pelanggan SERING menunggak + 35% jumlah penunggak bulan ini + 20% Rupiah bulan ini
 * (masing-masing dibanding daerah tertinggi).
 */
export function rekapDaerahYarling(rowsByPeriode, periodeUrut, periodeAktif, opsi = {}) {
  const level = LEVEL_DAERAH[opsi.level] || LEVEL_DAERAH.kecamatan;
  const W = Math.max(1, opsi.jendela || 6);
  const idx = periodeUrut.indexOf(periodeAktif);
  const P = idx < 0 ? [] : periodeUrut.slice(Math.max(0, idx - W + 1), idx + 1);
  const minSering = Math.max(2, Math.ceil(P.length / 2)); // muncul di ≥ separuh bulan pada jendela
  const ikut = (r) => (opsi.hanyaUmumNonAmr === false ? true : !r.instansi && !r.amr);

  const peta = new Map();
  const ambilDaerah = (key) => {
    let d = peta.get(key);
    if (!d) {
      d = { key, tren: Object.fromEntries(P.map((p) => [p, { plg: 0, rp: 0 }])), idBulan: new Map(), plg: 0, rp: 0, rpbk: 0, lembar: 0, baris: [] };
      peta.set(key, d);
    }
    return d;
  };
  for (const p of P) {
    const sudah = new Set();
    for (const r of rowsByPeriode.get(p) || []) {
      if (!ikut(r)) continue;
      const d = ambilDaerah(level.ambil(r));
      const kunci = `${d.key}|${r.idpel}`;
      if (sudah.has(kunci)) continue; // IDPEL dobel dalam 1 bulan dihitung sekali
      sudah.add(kunci);
      d.tren[p].plg++;
      d.tren[p].rp += r.rptag;
      d.idBulan.set(r.idpel, (d.idBulan.get(r.idpel) || 0) + 1);
      if (p === periodeAktif) {
        d.plg++;
        d.rp += r.rptag;
        d.rpbk += r.rpbk;
        d.lembar += r.lembar;
        d.baris.push(r);
      }
    }
  }

  const sebelum = P.slice(0, -1).slice(-3);
  const daftar = [...peta.values()].map((d) => {
    let sering = 0;
    let seringAktif = 0;
    const idAktif = new Set(d.baris.map((r) => r.idpel));
    for (const [id, n] of d.idBulan) {
      if (n >= minSering) {
        sering++;
        if (idAktif.has(id)) seringAktif++;
      }
    }
    const rata3 = sebelum.length ? sebelum.reduce((a, p) => a + d.tren[p].plg, 0) / sebelum.length : null;
    const bulanAda = P.filter((p) => d.tren[p].plg > 0).length;
    return {
      ...d,
      pelangganUnik: d.idBulan.size,
      sering,
      seringAktif,
      rata3,
      tren3: rata3 ? ((d.plg - rata3) / rata3) * 100 : null,
      bulanAda,
      rataLembar: d.plg ? d.lembar / d.plg : 0
    };
  });
  const maks = (k) => Math.max(1, ...daftar.map((d) => d[k]));
  const mS = maks('sering');
  const mP = maks('plg');
  const mR = maks('rp');
  for (const d of daftar) d.skor = Math.round(100 * (0.45 * (d.sering / mS) + 0.35 * (d.plg / mP) + 0.2 * (d.rp / mR)));
  daftar.sort((a, b) => b.skor - a.skor || b.plg - a.plg || b.rp - a.rp);
  daftar.forEach((d, i) => (d.peringkat = i + 1));
  return { daftar, periode: P, minSering, level };
}

/** Bulan setelah periode (YYYYMM) */
export function periodeBerikut(p) {
  let th = +String(p).slice(0, 4);
  let bl = +String(p).slice(4, 6) + 1;
  if (bl > 12) {
    bl = 1;
    th++;
  }
  return `${th}${String(bl).padStart(2, '0')}`;
}

/** Bagi rute (RBM) ke beberapa petugas, seimbang berdasarkan jumlah pelanggan. */
export function bagiPetugas(rows, jumlahPetugas) {
  const n = Math.max(1, Number(jumlahPetugas) || 1);
  const rute = rekapPer(rows, (r) => r.rbm).sort((a, b) => b.pelanggan - a.pelanggan);
  const petugas = Array.from({ length: n }, (_, i) => ({ nama: `Petugas ${i + 1}`, rute: [], pelanggan: 0, rptag: 0 }));
  for (const rt of rute) {
    const p = petugas.reduce((min, x) => (x.pelanggan < min.pelanggan ? x : min), petugas[0]);
    p.rute.push(rt.key);
    p.pelanggan += rt.pelanggan;
    p.rptag += rt.rptag;
  }
  const petaRute = new Map();
  petugas.forEach((p) => p.rute.forEach((r) => petaRute.set(r, p.nama)));
  return { petugas, petaRute };
}

// ------------------- Jarak & rute terdekat -------------------

/** Jarak dua titik dalam km (rumus haversine) */
export function jarakKm(a, b) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/**
 * Urutkan kunjungan dengan rute terdekat (tetangga terdekat) mulai dari `awal`.
 * Pelanggan tanpa koordinat ditaruh di akhir.
 */
export function urutRuteTerdekat(rows, awal) {
  const ada = rows.filter((r) => r.lat && r.lng);
  const tanpa = rows.filter((r) => !(r.lat && r.lng));
  const hasil = [];
  let pos = awal || (ada[0] ? { lat: ada[0].lat, lng: ada[0].lng } : null);
  const sisa = [...ada];
  while (sisa.length && pos) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < sisa.length; i++) {
      const d = jarakKm(pos, sisa[i]);
      if (d < bestD) { bestD = d; best = i; }
    }
    const [r] = sisa.splice(best, 1);
    hasil.push({ ...r, jarak: bestD, urutan: hasil.length + 1 });
    pos = r;
  }
  return [...hasil, ...tanpa.map((r) => ({ ...r, jarak: null }))];
}

// ------------------- Mutasi antar bulan -------------------

export function mutasi(prevRows, curRows) {
  const prev = new Map(prevRows.map((r) => [r.idpel, r]));
  const cur = new Map(curRows.map((r) => [r.idpel, r]));
  const baru = [], keluar = [], naik = [], tetap = [];
  for (const [id, r] of cur) {
    const p = prev.get(id);
    if (!p) baru.push(r);
    else if (r.lembar > p.lembar) naik.push({ ...r, lembarLalu: p.lembar, rpLalu: p.rptag });
    else tetap.push({ ...r, lembarLalu: p.lembar, rpLalu: p.rptag });
  }
  for (const [id, p] of prev) if (!cur.has(id)) keluar.push(p);
  return { baru, keluar, naik, tetap };
}

// ------------------- Pareto (konsentrasi Rupiah) -------------------

export function pareto(rows) {
  const urut = [...rows].sort((a, b) => b.rptag - a.rptag);
  const total = urut.reduce((a, r) => a + r.rptag, 0) || 1;
  let kum = 0;
  const titik = [];
  const step = Math.max(1, Math.floor(urut.length / 60));
  urut.forEach((r, i) => {
    kum += r.rptag;
    if (i % step === 0 || i === urut.length - 1) {
      titik.push({ persenPelanggan: ((i + 1) / urut.length) * 100, persenRp: (kum / total) * 100 });
    }
  });
  // berapa % pelanggan menyumbang 80% Rupiah
  let k = 0, idx80 = 0;
  for (let i = 0; i < urut.length; i++) {
    k += urut[i].rptag;
    if (k / total >= 0.8) { idx80 = i + 1; break; }
  }
  return { titik, pelanggan80: idx80, persen80: urut.length ? (idx80 / urut.length) * 100 : 0 };
}

// ------------------- Distribusi lembar -------------------

export function distribusiLembar(rows) {
  const ember = [
    { key: '1 lembar', min: 1, max: 1 },
    { key: '2 lembar', min: 2, max: 2 },
    { key: '3–5 lembar', min: 3, max: 5 },
    { key: '6–12 lembar', min: 6, max: 12 },
    { key: '> 12 lembar', min: 13, max: Infinity }
  ];
  return ember.map((e) => {
    const isi = rows.filter((r) => r.lembar >= e.min && r.lembar <= e.max);
    return { key: e.key, pelanggan: isi.length, rptag: isi.reduce((a, r) => a + r.rptag, 0) };
  });
}

// ------------------- Pergerakan saldo tunggakan -------------------

/**
 * Pergerakan saldo dari bulan sebelumnya ke bulan ini (per IDPEL):
 * saldo awal + bertambah - berkurang = saldo akhir
 * - bertambah = pelanggan baru menunggak + kenaikan tunggakan pelanggan lama
 * - berkurang = pelanggan keluar dari daftar (bayar/putus) + penurunan tunggakan
 * nilai: fungsi yang mengambil Rupiah dari baris (default RPTAG)
 */
export function pergerakanSaldo(prevRows, curRows, nilai = (r) => r.rptag) {
  const prev = new Map(prevRows.map((r) => [r.idpel, nilai(r)]));
  const cur = new Map(curRows.map((r) => [r.idpel, nilai(r)]));
  let tambahBaru = 0, tambahNaik = 0, kurangLunas = 0, kurangTurun = 0;
  for (const [id, v] of cur) {
    if (!prev.has(id)) tambahBaru += v;
    else if (v > prev.get(id)) tambahNaik += v - prev.get(id);
    else kurangTurun += prev.get(id) - v;
  }
  for (const [id, v] of prev) if (!cur.has(id)) kurangLunas += v;
  const awal = [...prev.values()].reduce((a, b) => a + b, 0);
  const akhir = [...cur.values()].reduce((a, b) => a + b, 0);
  return { awal, akhir, tambahBaru, tambahNaik, kurangLunas, kurangTurun, tambah: tambahBaru + tambahNaik, kurang: kurangLunas + kurangTurun };
}
