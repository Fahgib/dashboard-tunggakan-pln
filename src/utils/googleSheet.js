import { parseWorkbook } from './excelParser.js';

// ---------------------------------------------------------------
//  Sumber data Google Sheets
//  Satu spreadsheet berisi banyak tab, mis. Detail_Data_Tunggakan_202601,
//  _202602, ... (gabungan semua file Excel). Tiap tab = satu bulan.
// ---------------------------------------------------------------

export const KEY_GSHEET_URL = 'pln_gsheet_url';
export const KEY_GSHEET_AUTO = 'pln_gsheet_auto';
export const KEY_GSHEET_TERAKHIR = 'pln_gsheet_terakhir';

/** Ambil ID dari link Google Sheet (atau ID polos). */
export function ambilIdSheet(link) {
  const s = String(link || '').trim();
  const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{25,}$/.test(s)) return s;
  return null;
}

async function cobaUnduh(url) {
  const res = await fetch(url, { cache: 'no-store' });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || type.includes('json') || type.includes('text/html')) {
    let pesan = `HTTP ${res.status}`;
    try {
      if (type.includes('json')) pesan = (await res.json()).error || pesan;
    } catch {
      /* abaikan */
    }
    const err = new Error(pesan);
    err.status = res.status;
    throw err;
  }
  return res.arrayBuffer();
}

/**
 * Unduh Google Sheet sebagai .xlsx.
 * 1) lewat /api/gsheet (fungsi Vercel, tidak kena CORS)
 * 2) bila tidak ada (npm run dev / file offline), langsung ke Google
 */
export async function unduhGoogleSheet(id) {
  let galatApi = null;
  if (/^https?:$/.test(window.location.protocol)) {
    try {
      return await cobaUnduh(`/api/gsheet?id=${encodeURIComponent(id)}`);
    } catch (e) {
      // 403/404 dari fungsi = pesan yang jelas, langsung tampilkan
      if (e.status === 403 || e.status === 404 || e.status === 400) throw e;
      galatApi = e;
    }
  }
  try {
    return await cobaUnduh(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`);
  } catch (e) {
    throw new Error(
      galatApi
        ? `${galatApi.message}. Pastikan sheet dibagikan "Siapa saja yang memiliki link"`
        : 'Browser tidak bisa mengambil Google Sheet langsung. Buka dashboard dari alamat Vercel, dan pastikan sheet dibagikan "Siapa saja yang memiliki link"'
    );
  }
}

/** Unduh + baca semua tab. Hasil sama dengan parseWorkbook (satu item per tab/bulan). */
export async function bacaGoogleSheet(link, tahunDefault) {
  const id = ambilIdSheet(link);
  if (!id) throw new Error('Link Google Sheet tidak valid');
  const buf = await unduhGoogleSheet(id);
  const sheets = parseWorkbook(buf, 'Google Sheet', tahunDefault);
  if (!sheets.length) throw new Error('Tidak ada tab berisi kolom IDPEL di Google Sheet ini');
  return sheets.map((s) => ({ ...s, fileName: `Google Sheet · ${s.sheetName}`, id: `gs-${s.sheetName}` }));
}
