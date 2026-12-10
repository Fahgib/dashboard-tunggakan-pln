// ---------------------------------------------------------------
//  Penyimpanan lokal di browser (IndexedDB) supaya data Excel yang
//  sudah diunggah tetap ada walau browser ditutup. Data TIDAK dikirim
//  ke server mana pun.
// ---------------------------------------------------------------

const DB_NAME = 'pln-tunggakan-db';
const DB_VERSION = 2;
const STORE = 'periode';
const STORE_LOKASI = 'lokasi';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Browser tidak mendukung IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'periode' });
      if (!db.objectStoreNames.contains(STORE_LOKASI)) db.createObjectStore(STORE_LOKASI, { keyPath: 'idpel' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn, storeName = STORE) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(storeName, mode);
    const store = t.objectStore(storeName);
    const out = fn(store);
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
  });
}

export const simpanPeriode = (item) => tx('readwrite', (s) => s.put(item));
export const hapusPeriode = (periode) => tx('readwrite', (s) => s.delete(periode));
export const hapusSemua = () => tx('readwrite', (s) => s.clear());
export const ambilSemuaPeriode = () => tx('readonly', (s) => s.getAll());

// data lokasi pelanggan (koordinat, kelurahan, kecamatan) per IDPEL
export const simpanLokasi = (list) => tx('readwrite', (s) => list.forEach((x) => s.put(x)), STORE_LOKASI);
export const ambilSemuaLokasi = () => tx('readonly', (s) => s.getAll(), STORE_LOKASI);
export const hapusSemuaLokasi = () => tx('readwrite', (s) => s.clear(), STORE_LOKASI);

// --------- localStorage untuk data kecil (pengaturan, status lapangan) ---------
export function bacaLokal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function tulisLokal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* penyimpanan penuh / mode privat: abaikan */
  }
}
