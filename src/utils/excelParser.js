import * as XLSX from 'xlsx';
import { NAMA_BULAN } from '../config/settings.js';

// ---------------------------------------------------------------
//  Pembaca file Excel "DETAIL DATA TUNGGAKAN" (format AP2T / laporan PLN)
//  - Judul kolom dicari otomatis (tidak harus di baris 7)
//  - Periode diambil dari nama sheet "Detail_Data_Tunggakan_202508",
//    kalau tidak ada dari nama file ("... Agustus 2025.xlsx")
// ---------------------------------------------------------------

const norm = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// nama kolom standar -> alias yang mungkin dipakai di file
const KOLOM = {
  idpel: ['IDPEL', 'IDPELANGGAN', 'NOPELANGGAN'],
  nama: ['NAMA', 'NAMAPELANGGAN'],
  alamat: ['ALAMAT', 'ALAMATPELANGGAN'],
  rbm: ['RBM', 'KODERBM', 'RUTE'],
  kdpemda: ['KDPEMDA'],
  gardu: ['GARDU', 'NAMAGARDU', 'KODEGARDU'],
  tarif: ['TARIF', 'GOLTARIF'],
  daya: ['DAYA', 'DAYAVA'],
  kogol: ['KOGOL'],
  satkerLegalisasi: ['SATKERLEGALISASI'],
  satkerMiv: ['SATKERMIV'],
  subkogol: ['SUBKOGOL'],
  lembar: ['LEMBAR', 'JMLLEMBAR', 'LBR'],
  rpptl: ['RPPTL'],
  rpbpju: ['RPBPJU'],
  rpppn: ['RPPPN'],
  rpmat: ['RPMAT'],
  tagsus: ['TAGSUS'],
  ujl: ['UJL'],
  rptag: ['RPTAG', 'RPTAGIHAN', 'TAGIHAN'],
  rpbk: ['RPBK', 'BIAYAKETERLAMBATAN'],
  // kolom lokasi (opsional, kalau ada di file)
  koordX: ['KOORDINATX', 'KOORDX', 'LATITUDE', 'LAT', 'LINTANG'],
  koordY: ['KOORDINATY', 'KOORDY', 'LONGITUDE', 'LONG', 'LNG', 'LON', 'BUJUR'],
  koordinat: ['KOORDINAT', 'LATLONG', 'LATLNG', 'TITIKKOORDINAT'],
  kelurahan: ['KELURAHAN', 'KEL', 'DESA', 'KELURAHANDESA', 'NAMAKELURAHAN', 'NAMAKEL'],
  kecamatan: ['KECAMATAN', 'KEC', 'NAMAKECAMATAN', 'NAMAKEC'],
  kota: ['KOTA', 'KOTAKABUPATEN', 'KABUPATEN', 'KABKOTA', 'NAMAKOTA'],
  kddk: ['KDDK']
};

// Angka koordinat: "-6,2278" / "-6.2278" / 106.84
function toKoord(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v !== 0 ? v : null;
  const s = String(v).trim().replace(/\s/g, '');
  const n = parseFloat(s.includes('.') ? s.replace(/,/g, '') : s.replace(',', '.'));
  return Number.isFinite(n) && n !== 0 ? n : null;
}

/** Ambil lat/lng dari baris; otomatis menukar bila Koordinat X ternyata lintang (Indonesia: lat -11..6, lng 95..141). */
function ambilKoordinat(a, b, gabung) {
  let x = toKoord(a);
  let y = toKoord(b);
  if ((x === null || y === null) && gabung) {
    const parts = String(gabung).split(/[;,\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      x = toKoord(parts[0]);
      y = toKoord(parts[1]);
    }
  }
  if (x === null || y === null) return {};
  const isLat = (v) => v >= -11.5 && v <= 6.5;
  const isLng = (v) => v >= 94 && v <= 142;
  if (isLat(x) && isLng(y)) return { lat: x, lng: y };
  if (isLng(x) && isLat(y)) return { lat: y, lng: x };
  return {};
}

function lokasiDariBaris(get, r) {
  const out = ambilKoordinat(get(r, 'koordX'), get(r, 'koordY'), get(r, 'koordinat'));
  const kel = clean(get(r, 'kelurahan'));
  const kec = clean(get(r, 'kecamatan'));
  const kota = clean(get(r, 'kota'));
  const kddk = clean(get(r, 'kddk'));
  if (kel) out.kelurahan = kel.toUpperCase();
  if (kec) out.kecamatan = kec.toUpperCase();
  if (kota) out.kota = kota.toUpperCase();
  if (kddk) out.kddk = kddk;
  return out;
}

export function toNumber(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let s = String(v).trim().replace(/rp/i, '').replace(/\s/g, '');
  // "1.234.567,89" (format Indonesia) -> 1234567.89
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

const clean = (v) => String(v ?? '').trim();

function cleanIdpel(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return v.toFixed(0);
  return String(v).replace(/\.0+$/, '').replace(/\D/g, '');
}

function periodeDariTeks(teks) {
  const s = String(teks || '');
  const m = s.match(/(20\d{2})[-_ ]?(0[1-9]|1[0-2])(?!\d)/);
  if (m) return `${m[1]}${m[2]}`;
  return null;
}

function bulanDariTeks(teks) {
  const s = String(teks || '').toLowerCase();
  const alias = [
    ['jan'], ['feb', 'peb'], ['mar'], ['apr'], ['mei', 'may'], ['jun'],
    ['jul'], ['agu', 'ags', 'aug'], ['sep'], ['okt', 'oct'], ['nov', 'nop'], ['des', 'dec']
  ];
  for (let i = 0; i < 12; i++) {
    if (s.includes(NAMA_BULAN[i].toLowerCase())) return i + 1;
  }
  for (let i = 0; i < 12; i++) {
    if (alias[i].some((a) => new RegExp(`(^|[^a-z])${a}`).test(s))) return i + 1;
  }
  return null;
}

/**
 * Tebak periode (YYYYMM) dari nama sheet / nama file.
 * @returns {{periode: string|null, bulan: number|null, tahun: number|null}}
 */
export function tebakPeriode(sheetName, fileName, tahunDefault) {
  const dariSheet = periodeDariTeks(sheetName);
  if (dariSheet) return { periode: dariSheet, bulan: +dariSheet.slice(4), tahun: +dariSheet.slice(0, 4) };
  const dariFile = periodeDariTeks(fileName);
  if (dariFile) return { periode: dariFile, bulan: +dariFile.slice(4), tahun: +dariFile.slice(0, 4) };
  const bulan = bulanDariTeks(fileName) || bulanDariTeks(sheetName);
  const thMatch = String(fileName).match(/20\d{2}/);
  const tahun = thMatch ? +thMatch[0] : tahunDefault || null;
  if (bulan && tahun) return { periode: `${tahun}${String(bulan).padStart(2, '0')}`, bulan, tahun };
  return { periode: null, bulan, tahun };
}

function cariBarisJudul(matrix) {
  const max = Math.min(matrix.length, 30);
  for (let i = 0; i < max; i++) {
    const cells = (matrix[i] || []).map(norm);
    if (cells.includes('IDPEL') || cells.includes('IDPELANGGAN')) return i;
  }
  return -1;
}

function petaKolom(headerRow) {
  const cells = headerRow.map(norm);
  const map = {};
  for (const [key, aliases] of Object.entries(KOLOM)) {
    const idx = cells.findIndex((c) => aliases.includes(c));
    if (idx >= 0) map[key] = idx;
  }
  return map;
}

function pisahGardu(raw) {
  const s = clean(raw);
  if (!s) return { garduKode: '', gardu: '-' };
  const [kode, ...rest] = s.split(' - ');
  return { garduKode: kode.trim(), gardu: (rest.join(' - ') || kode).trim() };
}

function pilihSatker(legal, miv) {
  const a = clean(legal);
  const b = clean(miv);
  const pakai = a && a !== '-' ? a : b && b !== '-' ? b : '';
  if (!pakai) return '';
  // "54720073 - KODAM JAYA - 15BL YON ZIKON 11" -> "KODAM JAYA - 15BL YON ZIKON 11"
  return pakai.replace(/^\d+\s*-\s*/, '');
}

/**
 * Baca satu file Excel -> daftar sheet yang berisi data tunggakan.
 * @param {ArrayBuffer} buffer
 * @param {string} fileName
 * @param {number} tahunDefault tahun yang dipakai bila periode tidak bisa ditebak
 */
export function parseWorkbook(buffer, fileName, tahunDefault) {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const hasil = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, raw: true, blankrows: false });
    const hdr = cariBarisJudul(matrix);
    if (hdr < 0) continue;

    const map = petaKolom(matrix[hdr]);
    if (map.idpel === undefined) continue;

    const get = (row, key) => (map[key] === undefined ? null : row[map[key]]);
    const rows = [];
    for (let i = hdr + 1; i < matrix.length; i++) {
      const r = matrix[i];
      if (!r) continue;
      const idpel = cleanIdpel(get(r, 'idpel'));
      if (!idpel || idpel.length < 6) continue;

      const rpptl = toNumber(get(r, 'rpptl'));
      const rpbpju = toNumber(get(r, 'rpbpju'));
      const rpppn = toNumber(get(r, 'rpppn'));
      let rptag = toNumber(get(r, 'rptag'));
      if (!rptag) rptag = rpptl + rpbpju + rpppn + toNumber(get(r, 'rpmat')) + toNumber(get(r, 'tagsus'));
      const kogolRaw = get(r, 'kogol');

      rows.push({
        idpel,
        nama: clean(get(r, 'nama')) || '-',
        alamat: clean(get(r, 'alamat')).replace(/^JL JL\.?\s*/i, 'JL '),
        rbm: clean(get(r, 'rbm')) || '-',
        kdpemda: clean(get(r, 'kdpemda')),
        ...pisahGardu(get(r, 'gardu')),
        tarif: clean(get(r, 'tarif')).toUpperCase() || '-',
        daya: toNumber(get(r, 'daya')),
        kogol: kogolRaw === null || kogolRaw === '' ? 0 : Math.round(toNumber(kogolRaw)),
        satker: pilihSatker(get(r, 'satkerLegalisasi'), get(r, 'satkerMiv')),
        subkogol: clean(get(r, 'subkogol')),
        lembar: Math.max(1, Math.round(toNumber(get(r, 'lembar')) || 1)),
        rpptl,
        rpbpju,
        rpppn,
        ujl: toNumber(get(r, 'ujl')),
        rptag,
        rpbk: toNumber(get(r, 'rpbk')),
        ...lokasiDariBaris(get, r)
      });
    }
    if (!rows.length) continue;

    const tebak = tebakPeriode(sheetName, fileName, tahunDefault);
    hasil.push({ sheetName, fileName, ...tebak, rows });
  }
  return hasil;
}

/**
 * Baca file DATA LOKASI pelanggan (opsional): minimal kolom IDPEL + koordinat
 * dan/atau KELURAHAN, KECAMATAN. Dipakai untuk peta & peringkat kecamatan.
 * @returns {{idpel:string, lat?:number, lng?:number, kelurahan?:string, kecamatan?:string, kota?:string, kddk?:string}[]}
 */
export function parseLokasi(buffer) {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const out = new Map();
  for (const sheetName of wb.SheetNames) {
    const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: null, raw: true, blankrows: false });
    const hdr = cariBarisJudul(matrix);
    if (hdr < 0) continue;
    const map = petaKolom(matrix[hdr]);
    const get = (row, key) => (map[key] === undefined ? null : row[map[key]]);
    for (let i = hdr + 1; i < matrix.length; i++) {
      const r = matrix[i];
      if (!r) continue;
      const idpel = cleanIdpel(get(r, 'idpel'));
      if (!idpel || idpel.length < 6) continue;
      const lok = lokasiDariBaris(get, r);
      if (Object.keys(lok).length) out.set(idpel, { idpel, ...lok });
    }
  }
  return [...out.values()];
}

// ---------------- Ekspor ke Excel ----------------
export function exportKeExcel(namaFile, sheets) {
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ nama, data }) => {
    const ws = XLSX.utils.json_to_sheet(data.length ? data : [{ Keterangan: 'Tidak ada data' }]);
    const cols = Object.keys(data[0] || { Keterangan: '' });
    ws['!cols'] = cols.map((c) => ({
      wch: Math.min(45, Math.max(c.length + 2, ...data.slice(0, 200).map((d) => String(d[c] ?? '').length + 1)))
    }));
    XLSX.utils.book_append_sheet(wb, ws, nama.slice(0, 31));
  });
  XLSX.writeFile(wb, namaFile.endsWith('.xlsx') ? namaFile : `${namaFile}.xlsx`);
}
