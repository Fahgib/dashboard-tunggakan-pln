import { BukuKerja, kolomHuruf } from './xlsxWriter.js';
import { NAMA_BULAN, KOGOL_LABEL, CHART_COLORS, APP_INFO, KCIC_IDPEL } from '../config/settings.js';
import { KATEGORI_DAYA } from './filter.js';
import { pergerakanSaldo } from './analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode } from './format.js';

// =====================================================================
//  LAPORAN TAHUNAN (Excel)
//  Menyusun satu file Excel per tahun dengan format "Laporan Tunggakan
//  AMR vs Non-AMR": Ringkasan, Grafik, Rincian, Pelanggan Terbesar,
//  Daftar Pelanggan, Rekap Saldo, Data, Keterangan.
//  Tabel ringkasan & rincian berisi RUMUS yang merujuk ke sheet Data
//  (beserta nilainya), jadi tetap hidup bila data diubah di Excel.
// =====================================================================

const FMT = '#,##0;-#,##0;"-"';
const PCT = '0.0%;-0.0%;"-"';
const WARNA_AMR = CHART_COLORS.light[0].replace('#', '');
const WARNA_NON = CHART_COLORS.light[1].replace('#', '');

const S = {
  judul1: { font: { b: 1, sz: 12 }, align: { h: 'center' } },
  judul2: { font: { b: 1, sz: 11 }, align: { h: 'center' } },
  judul4: { font: { b: 1 }, align: { h: 'center' } },
  bagian: { font: { b: 1 } },
  head: { font: { b: 1 }, fill: 'D9D9D9', border: 'thin', align: { h: 'center', v: 'center', wrap: true } },
  no: { border: 'thin', align: { h: 'center' } },
  teks: { border: 'thin' },
  teksWrap: { border: 'thin', align: { v: 'top', wrap: true } },
  angka: { border: 'thin', numFmt: FMT },
  persen: { border: 'thin', numFmt: PCT },
  persenC: { border: 'thin', numFmt: PCT, align: { h: 'center' } },
  totLabel: { font: { b: 1 }, fill: 'F2F2F2', border: 'total', align: { h: 'center' } },
  totAngka: { font: { b: 1 }, fill: 'F2F2F2', border: 'total', numFmt: FMT },
  totPersen: { font: { b: 1 }, fill: 'F2F2F2', border: 'total', numFmt: PCT },
  totPersenC: { font: { b: 1 }, fill: 'F2F2F2', border: 'total', numFmt: PCT, align: { h: 'center' } },
  catNo: { font: { sz: 9 }, align: { h: 'right', v: 'top' } },
  catTeks: { font: { sz: 9 }, align: { h: 'justify', v: 'top', wrap: true } },
  miring: { font: { sz: 9, i: 1 } },
  kecil: { font: { sz: 9 } },
  kecilTebal: { font: { sz: 9, b: 1 } },
  biasa: {},
  ketLabel: { align: { v: 'top' } },
  ketIsi: { align: { v: 'top', wrap: true } }
};

const pctAman = (a, b) => (b ? a / b : 0);
const kosongAgg = () => ({ plg: 0, lbr: 0, tag: 0, bk: 0 });
function tambahAgg(a, r) {
  a.plg++;
  a.lbr += r.lembar;
  a.tag += r.rptag;
  a.bk += r.rpbk;
}

/** Teks kriteria untuk COUNTIFS/SUMIFS ("R1", ">=3"); karakter * ? ~ di-escape. */
const kt = (s) => `"${String(s).replace(/"/g, '""').replace(/([*?~])/g, '~$1')}"`;

// diisi buatLaporanTahunan: ' (TANPA KCIC)' bila KCIC dikecualikan
let SUFIKS_JUDUL = '';

function judulLaporan(ws, kolAkhir, tahun, periodeTeks, baris4) {
  const k = kolomHuruf(kolAkhir);
  ws.gabungSel(`A1:${k}1`, 'LAPORAN TUNGGAKAN PELANGGAN PASCABAYAR', S.judul1);
  ws.gabungSel(`A2:${k}2`, `AMR DAN NON-AMR — ${APP_INFO.unit.toUpperCase()}`, S.judul2);
  ws.gabungSel(`A3:${k}3`, `PERIODE ${periodeTeks.toUpperCase()}${SUFIKS_JUDUL}`, S.judul2);
  if (baris4) ws.gabungSel(`A4:${k}4`, baris4, S.judul4);
}

function catatanBernomor(ws, mulai, kolAkhir, daftar, tinggiPerBaris = 12.5, karakterPerBaris = 150) {
  let r = mulai;
  daftar.forEach((teks, i) => {
    ws.sel(`A${r}`, `${i + 1}.`, S.catNo);
    ws.gabungSel(`B${r}:${kolomHuruf(kolAkhir)}${r}`, teks, S.catTeks);
    ws.tinggi(r, Math.max(1, Math.ceil(teks.length / karakterPerBaris)) * tinggiPerBaris);
    r++;
  });
  return r;
}

/**
 * Bangun file Excel laporan tahunan.
 * @param {object} p
 * @param {number|string} p.tahun
 * @param {Map<string, object[]>} p.rowsByPeriode  baris per periode (sudah diperkaya; boleh sudah tersaring)
 * @param {string[]} p.periodeUrut                 semua periode yang ada (urut)
 * @param {object} p.settings
 * @param {string} [p.ringkasanFilter]             teks filter yang dipakai (kosong = tanpa filter)
 * @param {(x:number)=>void} [p.onProgres]
 * @returns {Promise<{blob: Blob, namaFile: string, info: object}>}
 */
export async function buatLaporanTahunan({ tahun, rowsByPeriode, periodeUrut, settings, ringkasanFilter = '', tanpaKcic = false, onProgres }) {
  tahun = String(tahun);
  SUFIKS_JUDUL = tanpaKcic ? ' (TANPA KCIC)' : '';
  const teksKcic = `Data TIDAK termasuk ${KCIC_IDPEL.length} pelanggan KCIC (IDPEL ${KCIC_IDPEL.map((x) => `${x.idpel} ${x.nama}`).join('; ')}).`;
  const P = periodeUrut.filter((p) => p.startsWith(tahun) && rowsByPeriode.get(p)?.length);
  if (!P.length) throw new Error(`Tidak ada data untuk tahun ${tahun}.`);
  const pAkhir = P[P.length - 1];
  const bAkhir = +pAkhir.slice(4);
  const nAkhir = +pAkhir;
  const bulanAda = P.map((p) => +p.slice(4));
  const bulanKosong = [];
  for (let b = bulanAda[0]; b <= bAkhir; b++) if (!bulanAda.includes(b)) bulanKosong.push(NAMA_BULAN[b - 1]);
  const periodeTeks =
    P.length === 1 ? `${NAMA_BULAN[bulanAda[0] - 1]} ${tahun}` : `${NAMA_BULAN[bulanAda[0] - 1]} s.d. ${NAMA_BULAN[bAkhir - 1]} ${tahun}`;
  const namaAkhir = `${NAMA_BULAN[bAkhir - 1]} ${tahun}`;
  const golongan = (r) => (r.amr ? 'AMR' : 'Non-AMR');
  const wilayahDari = (r) => r.wilayah || 'Tidak tersedia';

  // ------------------------------------------------------------
  //  Kumpulkan data
  // ------------------------------------------------------------
  const semuaBaris = [];
  for (const p of P) for (const r of rowsByPeriode.get(p)) semuaBaris.push(r);
  semuaBaris.sort((a, b) => (a.idpel < b.idpel ? -1 : a.idpel > b.idpel ? 1 : a.periode < b.periode ? -1 : a.periode > b.periode ? 1 : 0));
  const N = semuaBaris.length + 1; // baris terakhir sheet Data
  const D = (kol) => `Data!$${kol}$2:$${kol}$${N}`;

  const perBulan = {};
  for (let b = 1; b <= 12; b++) perBulan[b] = { amr: kosongAgg(), non: kosongAgg() };
  for (const p of P) {
    const b = +p.slice(4);
    for (const r of rowsByPeriode.get(p)) tambahAgg(r.amr ? perBulan[b].amr : perBulan[b].non, r);
  }

  // per pelanggan selama tahun ini
  const perPelanggan = new Map();
  for (const r of semuaBaris) {
    let x = perPelanggan.get(r.idpel);
    if (!x) {
      x = { idpel: r.idpel, bulan: [], akhir: null };
      perPelanggan.set(r.idpel, x);
    }
    x.bulan.push(+r.periode.slice(4));
    x.akhir = r; // baris urut periode, jadi yang terakhir = posisi terakhir
  }
  const daftarPelanggan = [...perPelanggan.values()];

  const barisAkhir = rowsByPeriode.get(pAkhir);

  const wb = new BukuKerja({ judul: `Laporan Tunggakan AMR vs Non-AMR ${tahun}`, pembuat: `${APP_INFO.nama} — ${APP_INFO.unit}` });

  // =============================================================
  //  1. RINGKASAN
  // =============================================================
  const ws1 = wb.tambahLembar('Ringkasan', { gridLines: false, aktif: true });
  ws1.kolom([5, 12, 11, 16, 17, 15, 16, 11, 17, 17, 14, 11, 17, 15]);
  judulLaporan(ws1, 13, tahun, periodeTeks);

  ws1.sel('A6', 'A. REKAPITULASI TUNGGAKAN PER BULAN', S.bagian);
  ws1.gabungSel('A7:A8', 'No.', S.head);
  ws1.gabungSel('B7:B8', 'Bulan', S.head);
  ws1.gabungSel('C7:F7', 'AMR', S.head);
  ws1.gabungSel('G7:J7', 'Non-AMR', S.head);
  ws1.gabungSel('K7:N7', 'Jumlah', S.head);
  ['C', 'G', 'K'].forEach((k0) => {
    const i = k0.charCodeAt(0) - 65;
    ['Pelanggan', 'Lembar', 'Tagihan (Rp)', 'Biaya Keterlambatan (Rp)'].forEach((t, j) => ws1.sel(`${kolomHuruf(i + j)}8`, t, S.head));
  });
  ws1.tinggi(8, 42);

  for (let b = 1; b <= 12; b++) {
    const r = 8 + b;
    const a = perBulan[b].amr;
    const n = perBulan[b].non;
    ws1.sel(`A${r}`, b, S.no);
    ws1.sel(`B${r}`, NAMA_BULAN[b - 1], S.teks);
    const per = `${D('B')},${tahun}00+$A${r}`;
    const isi = (kol, g, nilai) => {
      const gol = `${D('O')},${kt(g)}`;
      return kol === 'plg'
        ? { f: `COUNTIFS(${per},${gol})`, v: nilai }
        : { f: `SUMIFS(${D(kol)},${per},${gol})`, v: nilai };
    };
    ws1.sel(`C${r}`, isi('plg', 'AMR', a.plg), S.angka);
    ws1.sel(`D${r}`, isi('K', 'AMR', a.lbr), S.angka);
    ws1.sel(`E${r}`, isi('L', 'AMR', a.tag), S.angka);
    ws1.sel(`F${r}`, isi('M', 'AMR', a.bk), S.angka);
    ws1.sel(`G${r}`, isi('plg', 'Non-AMR', n.plg), S.angka);
    ws1.sel(`H${r}`, isi('K', 'Non-AMR', n.lbr), S.angka);
    ws1.sel(`I${r}`, isi('L', 'Non-AMR', n.tag), S.angka);
    ws1.sel(`J${r}`, isi('M', 'Non-AMR', n.bk), S.angka);
    ws1.sel(`K${r}`, { f: `C${r}+G${r}`, v: a.plg + n.plg }, S.angka);
    ws1.sel(`L${r}`, { f: `D${r}+H${r}`, v: a.lbr + n.lbr }, S.angka);
    ws1.sel(`M${r}`, { f: `E${r}+I${r}`, v: a.tag + n.tag }, S.angka);
    ws1.sel(`N${r}`, { f: `F${r}+J${r}`, v: a.bk + n.bk }, S.angka);
  }
  const kolA = { C: ['amr', 'plg'], D: ['amr', 'lbr'], E: ['amr', 'tag'], F: ['amr', 'bk'], G: ['non', 'plg'], H: ['non', 'lbr'], I: ['non', 'tag'], J: ['non', 'bk'] };
  const nilaiKolA = (k, b) => {
    if (kolA[k]) return perBulan[b][kolA[k][0]][kolA[k][1]];
    const pas = { K: 'C', L: 'D', M: 'E', N: 'F' }[k];
    return perBulan[b].amr[kolA[pas][1]] + perBulan[b].non[kolA[pas][1]];
  };
  ws1.gabungSel('A21:B21', 'Jumlah', S.totLabel);
  ws1.gabungSel('A22:B22', 'Rata-rata per Bulan', S.totLabel);
  'CDEFGHIJKLMN'.split('').forEach((k) => {
    let jml = 0;
    for (let b = 1; b <= 12; b++) jml += nilaiKolA(k, b);
    ws1.sel(`${k}21`, { f: `SUM(${k}9:${k}20)`, v: jml }, S.totAngka);
    ws1.sel(`${k}22`, { f: `IFERROR(SUM(${k}9:${k}20)/COUNTIF($K$9:$K$20,">0"),0)`, v: pctAman(jml, P.length) }, S.totAngka);
  });

  // ---- B. Komposisi & perubahan ----
  ws1.sel('A25', 'B. KOMPOSISI DAN PERUBAHAN TUNGGAKAN AMR DAN NON-AMR', S.bagian);
  ws1.gabungSel('A26:A27', 'No.', S.head);
  ws1.gabungSel('B26:B27', 'Bulan', S.head);
  ws1.gabungSel('C26:E26', 'AMR', S.head);
  ws1.gabungSel('F26:H26', 'Non-AMR', S.head);
  ws1.gabungSel('I26:K26', 'Jumlah', S.head);
  ws1.gabungSel('L26:N27', 'Perubahan Tagihan dari Bulan Sebelumnya', S.head);
  ['Pelanggan', 'Tagihan (Rp)', '% Tagihan', 'Pelanggan', 'Tagihan (Rp)', '% Tagihan', 'Pelanggan', 'Tagihan (Rp)', 'Rata-rata Tagihan per Pelanggan (Rp)'].forEach((t, j) =>
    ws1.sel(`${kolomHuruf(2 + j)}27`, t, S.head)
  );
  ws1.tinggi(27, 42);
  const nilaiB = [];
  for (let b = 1; b <= 12; b++) {
    const r = 27 + b;
    const ra = 8 + b;
    const a = perBulan[b].amr;
    const n = perBulan[b].non;
    const tot = a.tag + n.tag;
    const totPlg = a.plg + n.plg;
    const prevTot = b > 1 ? perBulan[b - 1].amr.tag + perBulan[b - 1].non.tag : 0;
    const ubah = b > 1 && prevTot && tot ? tot / prevTot - 1 : 0;
    nilaiB.push({ pA: pctAman(a.tag, tot), pN: pctAman(n.tag, tot), rata: pctAman(tot, totPlg), ubah, ada: totPlg > 0 });
    ws1.sel(`A${r}`, b, S.no);
    ws1.sel(`B${r}`, NAMA_BULAN[b - 1], S.teks);
    ws1.sel(`C${r}`, { f: `C${ra}`, v: a.plg }, S.angka);
    ws1.sel(`D${r}`, { f: `E${ra}`, v: a.tag }, S.angka);
    ws1.sel(`E${r}`, { f: `IFERROR(D${r}/J${r},0)`, v: pctAman(a.tag, tot) }, S.persen);
    ws1.sel(`F${r}`, { f: `G${ra}`, v: n.plg }, S.angka);
    ws1.sel(`G${r}`, { f: `I${ra}`, v: n.tag }, S.angka);
    ws1.sel(`H${r}`, { f: `IFERROR(G${r}/J${r},0)`, v: pctAman(n.tag, tot) }, S.persen);
    ws1.sel(`I${r}`, { f: `K${ra}`, v: totPlg }, S.angka);
    ws1.sel(`J${r}`, { f: `M${ra}`, v: tot }, S.angka);
    ws1.sel(`K${r}`, { f: `IFERROR(J${r}/I${r},0)`, v: pctAman(tot, totPlg) }, S.angka);
    ws1.gabungSel(`L${r}:N${r}`, b === 1 ? '-' : { f: `IF(OR(M${ra - 1}=0,M${ra}=0),0,M${ra}/M${ra - 1}-1)`, v: ubah }, S.persenC);
  }
  const rataAda = (fn) => {
    const x = nilaiB.filter((d) => d.ada);
    return x.length ? x.reduce((s, d) => s + fn(d), 0) / x.length : 0;
  };
  ws1.gabungSel('A40:B40', 'Rata-rata per Bulan', S.totLabel);
  const ubahNonNol = nilaiB.slice(1).filter((d) => d.ubah !== 0);
  [
    ['C', 'A'],
    ['D', 'A'],
    ['E', 'P', (d) => d.pA],
    ['F', 'A'],
    ['G', 'A'],
    ['H', 'P', (d) => d.pN],
    ['I', 'A'],
    ['J', 'A'],
    ['K', 'A', (d) => d.rata]
  ].forEach(([k, jenis, fn]) => {
    const f = `IFERROR(AVERAGEIF($I$28:$I$39,">0",${k}28:${k}39),0)`;
    const v = fn ? rataAda(fn) : ws1Nilai(k);
    ws1.sel(`${k}40`, { f, v }, jenis === 'P' ? S.totPersen : S.totAngka);
  });
  function ws1Nilai(k) {
    const peta = { C: (b) => perBulan[b].amr.plg, D: (b) => perBulan[b].amr.tag, F: (b) => perBulan[b].non.plg, G: (b) => perBulan[b].non.tag, I: (b) => perBulan[b].amr.plg + perBulan[b].non.plg, J: (b) => perBulan[b].amr.tag + perBulan[b].non.tag };
    let s = 0;
    let n = 0;
    for (let b = 1; b <= 12; b++) {
      if (perBulan[b].amr.plg + perBulan[b].non.plg > 0) {
        s += peta[k](b);
        n++;
      }
    }
    return n ? s / n : 0;
  }
  ws1.gabungSel('L40:N40', { f: 'IFERROR(AVERAGEIF(L29:L39,"<>0"),0)', v: ubahNonNol.length ? ubahNonNol.reduce((s, d) => s + d.ubah, 0) / ubahNonNol.length : 0 }, S.totPersenC);

  // ---- C. Catatan ----
  const kriteriaAmr = [
    settings.amrRbmKeyword ? `kode RBM mengandung "${settings.amrRbmKeyword}"` : null,
    settings.amrMinDaya ? `daya ≥ ${formatAngka(settings.amrMinDaya)} VA` : null,
    settings.amrIdpelList?.length ? `IDPEL termasuk ${formatAngka(settings.amrIdpelList.length)} IDPEL pada daftar AMR di menu Pengaturan` : null
  ].filter(Boolean);
  const catatan = [
    `Sumber data: file DETAIL DATA TUNGGAKAN bulanan yang diunggah ke aplikasi ${APP_INFO.nama} (${APP_INFO.unit}), periode ${periodeTeks} (${P.length} bulan tersedia${
      bulanKosong.length ? `; bulan tanpa data: ${bulanKosong.join(', ')}` : ''
    }).`,
    'Tunggakan adalah posisi (saldo) tunggakan pada akhir bulan sesuai file bulan tersebut. Tagihan adalah nilai RPTAG dan belum termasuk biaya keterlambatan (RPBK).',
    `Pelanggan AMR adalah pelanggan dengan ${kriteriaAmr.length ? kriteriaAmr.join(' atau ') : 'kriteria AMR pada menu Pengaturan'} (sesuai menu Pengaturan aplikasi); selain itu Non-AMR.`,
    'Lembar adalah jumlah rekening yang belum dibayar (lama tunggakan dalam bulan).',
    'Jumlah pelanggan per bulan dihitung dari IDPEL yang berbeda. Baris "Jumlah" merupakan penjumlahan per bulan, bukan jumlah pelanggan unik atau saldo akhir tahun; jumlah pelanggan unik ada di sheet Daftar Pelanggan dan saldo akhir di sheet Rekap Saldo.',
    ringkasanFilter
      ? `Laporan ini disusun dengan filter aplikasi: ${ringkasanFilter}.`
      : 'Laporan ini disusun dari seluruh data tanpa filter. Rata-rata per bulan dihitung dari bulan yang memiliki data.',
    tanpaKcic ? `TANPA KCIC: ${teksKcic}` : null
  ].filter(Boolean);
  ws1.sel('A43', 'C. CATATAN', S.bagian);
  let r1 = catatanBernomor(ws1, 44, 13, catatan, 12.5, 165);

  // ---- D. Hal yang perlu diperhatikan (otomatis) ----
  const sorotan = buatSorotan({ P, perBulan, daftarPelanggan, barisAkhir, namaAkhir, settings, tahun });
  r1 += 1;
  ws1.sel(`A${r1}`, 'D. HAL YANG PERLU DIPERHATIKAN', S.bagian);
  r1 = catatanBernomor(ws1, r1 + 1, 13, sorotan, 12.5, 165);
  r1 += 2;
  ws1.sel(`B${r1}`, 'Dibuat oleh,', S.biasa);
  ws1.sel(`K${r1}`, 'Diperiksa oleh,', S.biasa);
  ws1.sel(`B${r1 + 4}`, '(.....................................)', S.biasa);
  ws1.sel(`K${r1 + 4}`, '(.....................................)', S.biasa);


  // =============================================================
  //  2. GRAFIK
  // =============================================================
  const ws2 = wb.tambahLembar('Grafik', { gridLines: false });
  ws2.kolom(Array(16).fill(10.5));
  judulLaporan(ws2, 15, tahun, periodeTeks, 'GRAFIK BULANAN DAN POSISI AKHIR');

  const wsR = wb.tambahLembar('Rincian', { gridLines: false });
  wsR.kolom([5, 40, 11, 17, 15, 11, 17, 15, 11, 17, 15, 11]);
  judulLaporan(wsR, 11, tahun, periodeTeks, `RINCIAN TUNGGAKAN POSISI ${namaAkhir.toUpperCase()}`);

  const aggPer = (rows, keyFn) => {
    const m = new Map();
    for (const r of rows) {
      const k = keyFn(r);
      if (!m.has(k)) m.set(k, { amr: kosongAgg(), non: kosongAgg() });
      tambahAgg(r.amr ? m.get(k).amr : m.get(k).non, r);
    }
    return m;
  };

  /** Tulis satu tabel rincian; kembalikan { baris berikutnya, barisAwal, barisAkhir }. */
  function tabelRincian(mulai, judul, item, catatanBawah, opsi = {}) {
    let r = mulai;
    wsR.sel(`A${r}`, judul, S.bagian);
    r++;
    wsR.gabungSel(`A${r}:A${r + 1}`, 'No.', S.head);
    wsR.gabungSel(`B${r}:B${r + 1}`, 'Uraian', S.head);
    wsR.gabungSel(`C${r}:E${r}`, 'AMR', S.head);
    wsR.gabungSel(`F${r}:H${r}`, 'Non-AMR', S.head);
    wsR.gabungSel(`I${r}:K${r}`, 'Jumlah', S.head);
    wsR.gabungSel(`L${r}:L${r + 1}`, '% Tagihan', S.head);
    ['Pelanggan', 'Tagihan (Rp)', 'Biaya Keterlambatan (Rp)', 'Pelanggan', 'Tagihan (Rp)', 'Biaya Keterlambatan (Rp)', 'Pelanggan', 'Tagihan (Rp)', 'Biaya Keterlambatan (Rp)'].forEach((t, j) =>
      wsR.sel(`${kolomHuruf(2 + j)}${r + 1}`, t, S.head)
    );
    wsR.tinggi(r + 1, 42);
    r += 2;
    const awal = r;
    const akhir = r + item.length - 1;
    const totTag = item.reduce((s, it) => s + it.amr.tag + it.non.tag, 0);
    const per = `${D('B')},${nAkhir}`;
    item.forEach((it, i) => {
      const krit = it.krit.map(([kol, k]) => `,${D(kol)},${k}`).join('');
      const f = (jenis, g) => {
        const gol = `,${D('O')},${kt(g)}`;
        return jenis === 'plg' ? `COUNTIFS(${per}${gol}${krit})` : `SUMIFS(${D(jenis)},${per}${gol}${krit})`;
      };
      wsR.sel(`A${r}`, i + 1, S.no);
      wsR.sel(`B${r}`, it.label, S.teks);
      wsR.sel(`C${r}`, { f: f('plg', 'AMR'), v: it.amr.plg }, S.angka);
      wsR.sel(`D${r}`, { f: f('L', 'AMR'), v: it.amr.tag }, S.angka);
      wsR.sel(`E${r}`, { f: f('M', 'AMR'), v: it.amr.bk }, S.angka);
      wsR.sel(`F${r}`, { f: f('plg', 'Non-AMR'), v: it.non.plg }, S.angka);
      wsR.sel(`G${r}`, { f: f('L', 'Non-AMR'), v: it.non.tag }, S.angka);
      wsR.sel(`H${r}`, { f: f('M', 'Non-AMR'), v: it.non.bk }, S.angka);
      wsR.sel(`I${r}`, { f: `C${r}+F${r}`, v: it.amr.plg + it.non.plg }, S.angka);
      wsR.sel(`J${r}`, { f: `D${r}+G${r}`, v: it.amr.tag + it.non.tag }, S.angka);
      wsR.sel(`K${r}`, { f: `E${r}+H${r}`, v: it.amr.bk + it.non.bk }, S.angka);
      wsR.sel(`L${r}`, { f: `IFERROR(J${r}/$J$${akhir + 1},0)`, v: pctAman(it.amr.tag + it.non.tag, totTag) }, S.persen);
      r++;
    });
    wsR.gabungSel(`A${r}:B${r}`, 'Jumlah', S.totLabel);
    const jml = (fn) => item.reduce((s, it) => s + fn(it), 0);
    const nilai = {
      C: jml((x) => x.amr.plg), D: jml((x) => x.amr.tag), E: jml((x) => x.amr.bk),
      F: jml((x) => x.non.plg), G: jml((x) => x.non.tag), H: jml((x) => x.non.bk),
      I: jml((x) => x.amr.plg + x.non.plg), J: totTag, K: jml((x) => x.amr.bk + x.non.bk), L: item.length ? 1 : 0
    };
    'CDEFGHIJKL'.split('').forEach((k) => wsR.sel(`${k}${r}`, { f: `SUM(${k}${awal}:${k}${akhir})`, v: nilai[k] }, k === 'L' ? S.totPersen : S.totAngka));
    r++;
    if (catatanBawah) {
      wsR.sel(`A${r}`, catatanBawah, S.miring);
      r++;
    }
    void opsi;
    return { r: r + 2, awal, akhir };
  }

  const urutTag = (m) => [...m.entries()].sort((a, b) => b[1].amr.tag + b[1].non.tag - (a[1].amr.tag + a[1].non.tag));

  // A. Jumlah lembar
  const EMBER_LEMBAR = [
    { label: '1 lembar', min: 1, max: 1, krit: [['K', '1']] },
    { label: '2 lembar', min: 2, max: 2, krit: [['K', '2']] },
    { label: '3–5 lembar', min: 3, max: 5, krit: [['K', '">=3"'], ['K', '"<=5"']] },
    { label: '6–12 lembar', min: 6, max: 12, krit: [['K', '">=6"'], ['K', '"<=12"']] },
    { label: 'Lebih dari 12 lembar', min: 13, max: Infinity, krit: [['K', '">=13"']] }
  ];
  const itemLembar = EMBER_LEMBAR.map((e) => {
    const isi = { amr: kosongAgg(), non: kosongAgg() };
    for (const r of barisAkhir) if (r.lembar >= e.min && r.lembar <= e.max) tambahAgg(r.amr ? isi.amr : isi.non, r);
    return { label: e.label, krit: e.krit, ...isi };
  });
  let rr = 6;
  const tA = tabelRincian(rr, 'A. BERDASARKAN JUMLAH LEMBAR (LAMA TUNGGAKAN)', itemLembar, 'Lembar = jumlah rekening yang belum dibayar.');
  rr = tA.r;

  // B. Tarif
  const itemTarif = urutTag(aggPer(barisAkhir, (r) => r.tarif)).map(([k, v]) => ({ label: k, krit: [['F', kt(k)]], ...v }));
  const tB = tabelRincian(rr, 'B. BERDASARKAN TARIF', itemTarif, 'Diurutkan berdasarkan nilai tagihan terbesar.');
  rr = tB.r;

  // C. Daya (kelompok daya sama seperti di aplikasi)
  const BATAS_DAYA = [
    [0, 900],
    [901, 2200],
    [2201, 6600],
    [6601, 33000],
    [33001, 197000],
    [197001, 999999999]
  ];
  const itemDaya = BATAS_DAYA.map(([lo, hi], i) => {
    const isi = { amr: kosongAgg(), non: kosongAgg() };
    for (const r of barisAkhir) if (r.daya >= lo && r.daya <= hi) tambahAgg(r.amr ? isi.amr : isi.non, r);
    return { label: KATEGORI_DAYA[i], krit: [['G', `">=${lo}"`], ['G', `"<=${hi}"`]], ...isi };
  });
  const tC = tabelRincian(rr, 'C. BERDASARKAN DAYA', itemDaya, 'Kelompok daya sama dengan filter daya di aplikasi.');
  rr = tC.r;

  // D. Wilayah / kecamatan
  const itemWil = urutTag(aggPer(barisAkhir, wilayahDari)).map(([k, v]) => ({ label: k, krit: [['P', kt(k)]], ...v }));
  const tD = tabelRincian(
    rr,
    'D. BERDASARKAN WILAYAH / KECAMATAN',
    itemWil,
    'Kecamatan dari file lokasi pelanggan; bila tidak ada, diperkirakan dari alamat/gardu seperti di menu Wilayah & Gardu.'
  );
  rr = tD.r;

  // E. KOGOL
  const aggKogol = aggPer(barisAkhir, (r) => r.kogol ?? 0);
  const itemKogol = [...aggKogol.keys()]
    .sort((a, b) => a - b)
    .map((k) => ({ label: `${k} - ${KOGOL_LABEL[k] ?? 'Lainnya'}`, krit: [['H', String(k)]], ...aggKogol.get(k) }));
  const tE = tabelRincian(rr, 'E. BERDASARKAN KOGOL (GOLONGAN PELANGGAN)', itemKogol, 'KOGOL 1–3 = instansi (TNI/POLRI, instansi vertikal, pemda).');
  rr = tE.r;

  // F. RBM 15 terbesar
  const itemRbm = urutTag(aggPer(barisAkhir, (r) => r.rbm))
    .slice(0, 15)
    .map(([k, v]) => ({ label: k, krit: [['I', kt(k)]], ...v }));
  const tF = tabelRincian(rr, 'F. BERDASARKAN RBM (15 TERBESAR)', itemRbm, 'Persentase dihitung terhadap jumlah 15 RBM pada tabel ini.');
  rr = tF.r;

  // G. Frekuensi menunggak
  const nPel = daftarPelanggan.length;
  const DP = (kol) => `'Daftar Pelanggan'!$${kol}$7:$${kol}$${6 + Math.max(nPel, 1)}`;
  const frek = {};
  for (let k = 1; k <= 12; k++) frek[k] = { amr: 0, non: 0 };
  for (const x of daftarPelanggan) frek[x.bulan.length][x.akhir.amr ? 'amr' : 'non']++;
  const totFrekA = daftarPelanggan.filter((x) => x.akhir.amr).length;
  const totFrekN = nPel - totFrekA;
  wsR.sel(`A${rr}`, `G. FREKUENSI MENUNGGAK PELANGGAN SELAMA ${tahun}`, S.bagian);
  rr++;
  wsR.gabungSel(`A${rr}:A${rr + 1}`, 'No.', S.head);
  wsR.gabungSel(`B${rr}:B${rr + 1}`, 'Jumlah Bulan Menunggak', S.head);
  wsR.gabungSel(`C${rr}:E${rr}`, 'Jumlah Pelanggan', S.head);
  wsR.gabungSel(`F${rr}:H${rr}`, '% Pelanggan', S.head);
  ['AMR', 'Non-AMR', 'Jumlah', 'AMR', 'Non-AMR', 'Jumlah'].forEach((t, j) => wsR.sel(`${kolomHuruf(2 + j)}${rr + 1}`, t, S.head));
  rr += 2;
  const gAwal = rr;
  const gAkhir = rr + 11;
  const gTot = gAkhir + 1;
  for (let k = 1; k <= 12; k++) {
    const r = rr;
    wsR.sel(`A${r}`, k, S.no);
    wsR.sel(`B${r}`, `${k} bulan`, S.teks);
    wsR.sel(`C${r}`, { f: `COUNTIFS(${DP('F')},"AMR",${DP('G')},${k})`, v: frek[k].amr }, S.angka);
    wsR.sel(`D${r}`, { f: `COUNTIFS(${DP('F')},"Non-AMR",${DP('G')},${k})`, v: frek[k].non }, S.angka);
    wsR.sel(`E${r}`, { f: `C${r}+D${r}`, v: frek[k].amr + frek[k].non }, S.angka);
    wsR.sel(`F${r}`, { f: `IFERROR(C${r}/C$${gTot},0)`, v: pctAman(frek[k].amr, totFrekA) }, S.persen);
    wsR.sel(`G${r}`, { f: `IFERROR(D${r}/D$${gTot},0)`, v: pctAman(frek[k].non, totFrekN) }, S.persen);
    wsR.sel(`H${r}`, { f: `IFERROR(E${r}/E$${gTot},0)`, v: pctAman(frek[k].amr + frek[k].non, nPel) }, S.persen);
    rr++;
  }
  wsR.gabungSel(`A${gTot}:B${gTot}`, 'Jumlah Pelanggan Unik', S.totLabel);
  const totG = { C: totFrekA, D: totFrekN, E: nPel, F: totFrekA ? 1 : 0, G: totFrekN ? 1 : 0, H: nPel ? 1 : 0 };
  'CDEFGH'.split('').forEach((k) => wsR.sel(`${k}${gTot}`, { f: `SUM(${k}${gAwal}:${k}${gAkhir})`, v: totG[k] }, 'FGH'.includes(k) ? S.totPersen : S.totAngka));
  rr = gTot + 2;
  // kelompok frekuensi (batas kronis dari Pengaturan)
  const kMin = Math.max(2, Math.min(12, settings.kronisMinBulan || 6));
  const kelompok = [];
  if (kMin > 3) {
    kelompok.push({ label: 'Sesekali (1–2 bulan)', a: 1, b: 2 });
    kelompok.push({ label: `Sering (3–${kMin - 1} bulan)`, a: 3, b: kMin - 1 });
  } else kelompok.push({ label: `Sesekali (1–${kMin - 1} bulan)`, a: 1, b: kMin - 1 });
  kelompok.push({ label: `Kronis (${kMin}–12 bulan)`, a: kMin, b: 12 });
  wsR.sel(`B${rr}`, 'Kelompok Frekuensi', S.head);
  wsR.sel(`C${rr}`, 'AMR', S.head);
  wsR.sel(`D${rr}`, 'Non-AMR', S.head);
  wsR.sel(`E${rr}`, 'Jumlah', S.head);
  rr++;
  for (const g of kelompok) {
    const ra = gAwal + g.a - 1;
    const rb = gAwal + g.b - 1;
    let a = 0;
    let n = 0;
    for (let k = g.a; k <= g.b; k++) {
      a += frek[k].amr;
      n += frek[k].non;
    }
    wsR.sel(`B${rr}`, g.label, S.teks);
    wsR.sel(`C${rr}`, { f: `SUM(C${ra}:C${rb})`, v: a }, S.angka);
    wsR.sel(`D${rr}`, { f: `SUM(D${ra}:D${rb})`, v: n }, S.angka);
    wsR.sel(`E${rr}`, { f: `SUM(E${ra}:E${rb})`, v: a + n }, S.angka);
    rr++;
  }
  rr++;
  wsR.sel(`A${rr}`, `Sumber: sheet Daftar Pelanggan (${P.length} bulan data tersedia). Batas kronis mengikuti menu Pengaturan (≥ ${kMin} bulan).`, S.miring);
  wsR.sel(`A${rr + 1}`, `Tabel A–F memakai posisi ${namaAkhir} (bulan terakhir yang tersedia pada tahun ${tahun}).`, S.miring);

  // ---- grafik (pakai posisi tabel di atas) ----
  const bulanNama = NAMA_BULAN.slice();
  const totMaks = Math.max(...Object.values(perBulan).map((x) => x.amr.tag + x.non.tag), 0);
  const skalaRp = totMaks >= 1e9 ? { fmt: '#,##0.0,,,', judul: 'Rp Miliar' } : { fmt: '#,##0,,', judul: 'Rp Juta' };
  const posisi = (kol, baris) => ({ kol, baris, lebar: 16.5, tinggi: 7.8 });
  ws2.tambahGrafik({
    jenis: 'kolom',
    susun: true,
    judul: 'Grafik 1. Tagihan Tunggakan per Bulan (AMR vs Non-AMR)',
    judulY: skalaRp.judul,
    formatY: skalaRp.fmt,
    kategori: { ref: "'Ringkasan'!$B$9:$B$20", nilai: bulanNama },
    seri: [
      { nama: 'AMR', ref: "'Ringkasan'!$E$9:$E$20", nilai: bulanNama.map((_, i) => perBulan[i + 1].amr.tag), warna: WARNA_AMR },
      { nama: 'Non-AMR', ref: "'Ringkasan'!$I$9:$I$20", nilai: bulanNama.map((_, i) => perBulan[i + 1].non.tag), warna: WARNA_NON }
    ],
    posisi: posisi(0, 5)
  });
  ws2.tambahGrafik({
    jenis: 'kolom',
    susun: true,
    judul: 'Grafik 2. Jumlah Pelanggan Menunggak per Bulan',
    judulY: 'Pelanggan',
    formatY: '#,##0',
    kategori: { ref: "'Ringkasan'!$B$9:$B$20", nilai: bulanNama },
    seri: [
      { nama: 'AMR', ref: "'Ringkasan'!$C$9:$C$20", nilai: bulanNama.map((_, i) => perBulan[i + 1].amr.plg), warna: WARNA_AMR },
      { nama: 'Non-AMR', ref: "'Ringkasan'!$G$9:$G$20", nilai: bulanNama.map((_, i) => perBulan[i + 1].non.plg), warna: WARNA_NON }
    ],
    posisi: posisi(9, 5)
  });
  const maksTarif = Math.max(...itemTarif.map((x) => x.amr.tag + x.non.tag), 0);
  const skalaTarif = maksTarif >= 1e9 ? { fmt: '#,##0.0,,,', judul: 'Rp Miliar' } : { fmt: '#,##0,,', judul: 'Rp Juta' };
  if (itemTarif.length) {
    ws2.tambahGrafik({
      jenis: 'batang',
      susun: true,
      judul: `Grafik 3. Tagihan per Tarif, Posisi ${namaAkhir}`,
      judulY: skalaTarif.judul,
      formatY: skalaTarif.fmt,
      celah: 40,
      kategori: { ref: `'Rincian'!$B$${tB.awal}:$B$${tB.akhir}`, nilai: itemTarif.map((x) => x.label) },
      seri: [
        { nama: 'AMR', ref: `'Rincian'!$D$${tB.awal}:$D$${tB.akhir}`, nilai: itemTarif.map((x) => x.amr.tag), warna: WARNA_AMR },
        { nama: 'Non-AMR', ref: `'Rincian'!$G$${tB.awal}:$G$${tB.akhir}`, nilai: itemTarif.map((x) => x.non.tag), warna: WARNA_NON }
      ],
      posisi: posisi(0, 24)
    });
  }
  ws2.tambahGrafik({
    jenis: 'kolom',
    susun: true,
    judul: `Grafik 4. Sebaran Pelanggan per Jumlah Lembar, Posisi ${namaAkhir}`,
    judulY: 'Pelanggan',
    formatY: '#,##0',
    celah: 50,
    kategori: { ref: `'Rincian'!$B$${tA.awal}:$B$${tA.akhir}`, nilai: itemLembar.map((x) => x.label) },
    seri: [
      { nama: 'AMR', ref: `'Rincian'!$C$${tA.awal}:$C$${tA.akhir}`, nilai: itemLembar.map((x) => x.amr.plg), warna: WARNA_AMR },
      { nama: 'Non-AMR', ref: `'Rincian'!$F$${tA.awal}:$F$${tA.akhir}`, nilai: itemLembar.map((x) => x.non.plg), warna: WARNA_NON }
    ],
    posisi: posisi(9, 24)
  });
  ws2.sel('A43', 'Sumber: sheet Ringkasan (tabel A) dan sheet Rincian (tabel A dan B). Warna AMR/Non-AMR sama dengan grafik di aplikasi.', S.miring);

  // =============================================================
  //  4. PELANGGAN TERBESAR
  // =============================================================
  const ws4 = wb.tambahLembar('Pelanggan Terbesar', { gridLines: false });
  ws4.kolom([5, 15, 34, 7, 11, 9, 12, 16, 15, 13]);
  judulLaporan(ws4, 9, tahun, periodeTeks, `20 PELANGGAN DENGAN TUNGGAKAN TERBESAR — POSISI ${namaAkhir.toUpperCase()}`);
  let r4 = 6;
  const bulanPer = new Map(daftarPelanggan.map((x) => [x.idpel, x.bulan.length]));
  for (const [kode, label, amr] of [
    ['A', 'AMR', true],
    ['B', 'NON-AMR', false]
  ]) {
    const g = amr ? 'AMR' : 'Non-AMR';
    const top = barisAkhir
      .filter((r) => r.amr === amr)
      .sort((a, b) => b.rptag - a.rptag)
      .slice(0, 20);
    const totGol = barisAkhir.filter((r) => r.amr === amr).reduce((s, r) => s + r.rptag, 0);
    ws4.sel(`A${r4}`, `${kode}. PELANGGAN ${label}`, S.bagian);
    r4++;
    ['No.', 'Idpel', 'Nama Pelanggan', 'Tarif', 'Daya (VA)', 'Lembar', `Jumlah Bulan Menunggak ${tahun}`, 'Tagihan (Rp)', 'Biaya Keterlambatan (Rp)', `% dari Tagihan ${g}`].forEach((t, j) =>
      ws4.sel(`${kolomHuruf(j)}${r4}`, t, S.head)
    );
    ws4.tinggi(r4, 42);
    r4++;
    const awal = r4;
    if (!top.length) {
      ws4.gabungSel(`A${r4}:J${r4}`, `Tidak ada pelanggan ${g} pada ${namaAkhir}.`, S.teks);
      r4++;
    }
    top.forEach((r, i) => {
      ws4.sel(`A${r4}`, i + 1, S.no);
      ws4.sel(`B${r4}`, r.idpel, S.teks);
      ws4.sel(`C${r4}`, r.nama, S.teks);
      ws4.sel(`D${r4}`, r.tarif, S.teks);
      ws4.sel(`E${r4}`, r.daya, S.angka);
      ws4.sel(`F${r4}`, r.lembar, S.angka);
      ws4.sel(`G${r4}`, bulanPer.get(r.idpel) || 1, S.angka);
      ws4.sel(`H${r4}`, r.rptag, S.angka);
      ws4.sel(`I${r4}`, r.rpbk, S.angka);
      ws4.sel(`J${r4}`, { f: `IFERROR(H${r4}/SUMIFS(${D('L')},${D('B')},${nAkhir},${D('O')},${kt(g)}),0)`, v: pctAman(r.rptag, totGol) }, S.persen);
      r4++;
    });
    const akhir = r4 - 1;
    ws4.gabungSel(`A${r4}:F${r4}`, `Jumlah ${top.length} Pelanggan ${g}`, S.totLabel);
    ws4.sel(`G${r4}`, null, S.totAngka);
    if (top.length) {
      ws4.sel(`H${r4}`, { f: `SUM(H${awal}:H${akhir})`, v: top.reduce((s, r) => s + r.rptag, 0) }, S.totAngka);
      ws4.sel(`I${r4}`, { f: `SUM(I${awal}:I${akhir})`, v: top.reduce((s, r) => s + r.rpbk, 0) }, S.totAngka);
      ws4.sel(`J${r4}`, { f: `SUM(J${awal}:J${akhir})`, v: pctAman(top.reduce((s, r) => s + r.rptag, 0), totGol) }, S.totPersen);
    } else ['H', 'I', 'J'].forEach((k) => ws4.sel(`${k}${r4}`, null, S.totAngka));
    r4 += 3;
  }
  ws4.sel(`A${r4 - 1}`, `Catatan: diurutkan berdasarkan tagihan (RPTAG) posisi ${namaAkhir}; jumlah bulan menunggak dihitung dari data ${tahun} yang tersedia.`, S.miring);

  // =============================================================
  //  5. DAFTAR PELANGGAN
  // =============================================================
  const ws5 = wb.tambahLembar('Daftar Pelanggan', { gridLines: true, freeze: 'C7' });
  ws5.kolom([7, 14, 32, 7, 10, 10, 11, 34, 11, 8, 15, 14, 18, 12, 24]);
  judulLaporan(ws5, 14, tahun, periodeTeks, `DAFTAR PELANGGAN YANG MENUNGGAK SELAMA ${tahun}`);
  const head5 = [
    'No.', 'Idpel', 'Nama Pelanggan', 'Tarif', 'Daya (VA)', 'Golongan', 'Jumlah Bulan Menunggak', 'Bulan Menunggak', 'Periode Terakhir',
    'Lembar Terakhir', 'Tagihan Terakhir (Rp)', 'Biaya Keterlambatan Terakhir (Rp)', `Status ${namaAkhir}`, 'RBM', 'Wilayah / Kecamatan'
  ];
  head5.forEach((t, j) => ws5.sel(`${kolomHuruf(j)}6`, t, S.head));
  ws5.tinggi(6, 42);
  ws5.opsi.autoFilter = `A6:O${6 + Math.max(nPel, 1)}`;
  const g0 = wb.gaya.id(S.biasa);
  const gA = wb.gaya.id({ numFmt: FMT });
  const st5 = [g0, g0, g0, g0, gA, g0, gA, g0, g0, gA, gA, gA, g0, g0, g0];
  const BS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  daftarPelanggan.forEach((x, i) => {
    const a = x.akhir;
    ws5.barisData(
      7 + i,
      [
        i + 1, x.idpel, a.nama, a.tarif, a.daya, golongan(a), x.bulan.length, x.bulan.map((b) => BS[b - 1]).join(', '), +a.periode,
        a.lembar, a.rptag, a.rpbk, a.periode === pAkhir ? 'Masih menunggak' : 'Tidak ada di data', a.rbm, wilayahDari(a)
      ],
      st5
    );
  });

  // =============================================================
  //  6. REKAP SALDO (pengganti Rekap Transaksi)
  // =============================================================
  const ws6 = wb.tambahLembar('Rekap Saldo', { gridLines: false });
  ws6.kolom([5, 12, 17, 17, 17, 17, 17, 17, 11, 11, 11, 11]);
  judulLaporan(ws6, 11, tahun, periodeTeks, 'REKAPITULASI PERGERAKAN SALDO TUNGGAKAN (RPTAG) PER BULAN');
  let r6 = 6;
  const idxPeriode = (p) => periodeUrut.indexOf(p);
  const SEG = [
    ['A', 'SEMUA PELANGGAN', () => true],
    ['B', 'PELANGGAN AMR', (r) => r.amr],
    ['C', 'PELANGGAN NON-AMR', (r) => !r.amr]
  ];
  const ringkasSaldo = [];
  for (const [kode, label, fn] of SEG) {
    ws6.sel(`A${r6}`, `${kode}. ${label}`, S.bagian);
    r6++;
    const h = r6;
    ws6.gabungSel(`A${h}:A${h + 1}`, 'No.', S.head);
    ws6.gabungSel(`B${h}:B${h + 1}`, 'Bulan', S.head);
    ws6.gabungSel(`C${h}:C${h + 1}`, 'Saldo Awal (Rp)', S.head);
    ws6.gabungSel(`D${h}:E${h}`, 'Bertambah', S.head);
    ws6.gabungSel(`F${h}:G${h}`, 'Berkurang', S.head);
    ws6.gabungSel(`H${h}:H${h + 1}`, 'Saldo Akhir (Rp)', S.head);
    ws6.gabungSel(`I${h}:I${h + 1}`, 'Perubahan', S.head);
    ws6.gabungSel(`J${h}:L${h}`, 'Jumlah Pelanggan', S.head);
    ['Pelanggan Baru Menunggak (Rp)', 'Kenaikan Tunggakan (Rp)', 'Pelanggan Keluar dari Daftar (Rp)', 'Penurunan Tunggakan (Rp)'].forEach((t, j) =>
      ws6.sel(`${kolomHuruf(3 + j)}${h + 1}`, t, S.head)
    );
    ['Baru', 'Keluar', 'Akhir'].forEach((t, j) => ws6.sel(`${kolomHuruf(9 + j)}${h + 1}`, t, S.head));
    ws6.tinggi(h + 1, 42);
    let r = h + 2;
    const awalT = r;
    const tot = { D: 0, E: 0, F: 0, G: 0, J: 0, K: 0 };
    let saldoAwalTahun = null;
    let saldoAkhirTahun = 0;
    let plgAkhir = 0;
    for (let b = 1; b <= 12; b++) {
      const p = `${tahun}${String(b).padStart(2, '0')}`;
      ws6.sel(`A${r}`, b, S.no);
      ws6.sel(`B${r}`, NAMA_BULAN[b - 1], S.teks);
      const rows = rowsByPeriode.get(p);
      if (!rows?.length) {
        'CDEFGHIJKL'.split('').forEach((k) => ws6.sel(`${k}${r}`, null, k === 'I' ? S.persenC : S.angka));
        r++;
        continue;
      }
      const cur = rows.filter(fn);
      const i = idxPeriode(p);
      const prevP = i > 0 ? periodeUrut[i - 1] : null;
      const prevRows = prevP ? (rowsByPeriode.get(prevP) || []).filter(fn) : null;
      const akhir = cur.reduce((s, x) => s + x.rptag, 0);
      if (prevRows) {
        const g = pergerakanSaldo(prevRows, cur);
        const idPrev = new Set(prevRows.map((x) => x.idpel));
        const idCur = new Set(cur.map((x) => x.idpel));
        let baru = 0;
        let keluar = 0;
        for (const id of idCur) if (!idPrev.has(id)) baru++;
        for (const id of idPrev) if (!idCur.has(id)) keluar++;
        if (saldoAwalTahun === null) saldoAwalTahun = g.awal;
        ws6.sel(`C${r}`, g.awal, S.angka);
        ws6.sel(`D${r}`, g.tambahBaru, S.angka);
        ws6.sel(`E${r}`, g.tambahNaik, S.angka);
        ws6.sel(`F${r}`, g.kurangLunas, S.angka);
        ws6.sel(`G${r}`, g.kurangTurun, S.angka);
        ws6.sel(`I${r}`, { f: `IFERROR(H${r}/C${r}-1,0)`, v: g.awal ? akhir / g.awal - 1 : 0 }, S.persenC);
        ws6.sel(`J${r}`, baru, S.angka);
        ws6.sel(`K${r}`, keluar, S.angka);
        tot.D += g.tambahBaru;
        tot.E += g.tambahNaik;
        tot.F += g.kurangLunas;
        tot.G += g.kurangTurun;
        tot.J += baru;
        tot.K += keluar;
      } else {
        ['C', 'D', 'E', 'F', 'G', 'J', 'K'].forEach((k) => ws6.sel(`${k}${r}`, null, S.angka));
        ws6.sel(`I${r}`, null, S.persenC);
      }
      ws6.sel(`H${r}`, akhir, S.angka);
      ws6.sel(`L${r}`, cur.length, S.angka);
      saldoAkhirTahun = akhir;
      plgAkhir = cur.length;
      r++;
    }
    const akhirT = r - 1;
    ws6.gabungSel(`A${r}:B${r}`, 'Jumlah', S.totLabel);
    ws6.sel(`C${r}`, saldoAwalTahun, S.totAngka);
    ['D', 'E', 'F', 'G', 'J', 'K'].forEach((k) => ws6.sel(`${k}${r}`, { f: `SUM(${k}${awalT}:${k}${akhirT})`, v: tot[k] }, S.totAngka));
    ws6.sel(`H${r}`, saldoAkhirTahun, S.totAngka);
    ws6.sel(`I${r}`, saldoAwalTahun ? { f: `IFERROR(H${r}/C${r}-1,0)`, v: saldoAkhirTahun / saldoAwalTahun - 1 } : null, S.totPersenC);
    ws6.sel(`L${r}`, plgAkhir, S.totAngka);
    ringkasSaldo.push({ label, awal: saldoAwalTahun, akhir: saldoAkhirTahun });
    r6 = r + 3;
  }
  ws6.sel(`A${r6 - 1}`, 'Catatan:', S.kecilTebal);
  [
    '1.  Saldo akhir = total tagihan (RPTAG) pada file bulan tersebut. Saldo awal = saldo akhir bulan sebelumnya yang tersedia di aplikasi (termasuk Desember tahun sebelumnya bila ada).',
    '2.  Saldo awal + bertambah − berkurang = saldo akhir. Bertambah = pelanggan baru menunggak + kenaikan tunggakan pelanggan lama; berkurang = pelanggan keluar dari daftar (bayar/putus) + penurunan tunggakan.',
    '3.  Baris Jumlah: kolom Saldo Awal = saldo awal tahun, kolom Saldo Akhir dan Pelanggan Akhir = posisi bulan terakhir yang tersedia. Sama dengan menu Saldo Tunggakan di aplikasi.'
  ].forEach((t, i) => ws6.sel(`A${r6 + i}`, t, S.kecil));

  // =============================================================
  //  7. DATA
  // =============================================================
  const wsD = wb.tambahLembar('Data', { gridLines: true, freeze: 'E2' });
  wsD.kolom([8, 9, 14, 32, 40, 7, 10, 7, 11, 24, 8, 15, 14, 15, 10, 24, 20, 30]);
  const headD = [
    'No.', 'Periode', 'Idpel', 'Nama Pelanggan', 'Alamat', 'Tarif', 'Daya (VA)', 'KOGOL', 'RBM', 'Gardu', 'Lembar', 'Tagihan / RPTAG (Rp)',
    'Biaya Keterlambatan / RPBK (Rp)', 'Total (Rp)', 'Golongan', 'Wilayah / Kecamatan', 'Kelurahan', 'Satker'
  ];
  headD.forEach((t, j) => wsD.sel(`${kolomHuruf(j)}1`, t, S.head));
  wsD.tinggi(1, 40);
  wsD.opsi.autoFilter = `A1:R${N}`;
  const stD = [g0, g0, g0, g0, g0, g0, g0, g0, g0, g0, g0, gA, gA, gA, g0, g0, g0, g0];
  semuaBaris.forEach((r, i) => {
    wsD.barisData(
      i + 2,
      [
        i + 1, +r.periode, r.idpel, r.nama, r.alamat, r.tarif, r.daya, r.kogol ?? 0, r.rbm, r.gardu, r.lembar, r.rptag, r.rpbk, r.rptag + r.rpbk,
        golongan(r), wilayahDari(r), r.kelurahan || '', r.satker || ''
      ],
      stD
    );
  });

  // =============================================================
  //  8. KETERANGAN
  // =============================================================
  const wsK = wb.tambahLembar('Keterangan', { gridLines: false, landscape: false });
  wsK.kolom([26, 16, 70, 16]);
  judulLaporan(wsK, 3, tahun, periodeTeks, 'KETERANGAN, DEFINISI DAN SUMBER DATA');
  let rk = 6;
  const baris = (label, isi) => {
    wsK.sel(`A${rk}`, label, S.ketLabel);
    wsK.gabungSel(`B${rk}:D${rk}`, isi, S.ketIsi);
    wsK.tinggi(rk, Math.max(1, Math.ceil(String(isi).length / 105)) * 13.5);
    rk++;
  };
  wsK.sel(`A${rk++}`, 'ISI FILE', S.bagian);
  baris('Ringkasan', 'Rekapitulasi per bulan AMR dan Non-AMR (pelanggan, lembar, tagihan, biaya keterlambatan), komposisi & perubahan, catatan, dan hal yang perlu diperhatikan.');
  baris('Grafik', 'Empat grafik asli Excel: tagihan per bulan, pelanggan per bulan, tagihan per tarif, dan sebaran lembar (bersumber dari sheet Ringkasan dan Rincian).');
  baris('Rincian', `Rincian posisi ${namaAkhir} berdasarkan jumlah lembar, tarif, daya, wilayah/kecamatan, KOGOL, RBM, serta frekuensi menunggak selama ${tahun}.`);
  baris('Pelanggan Terbesar', `20 pelanggan AMR dan 20 pelanggan Non-AMR dengan tagihan terbesar posisi ${namaAkhir}.`);
  baris('Daftar Pelanggan', `Daftar seluruh pelanggan yang pernah menunggak selama ${tahun} beserta jumlah dan bulan menunggak.`);
  baris('Rekap Saldo', 'Pergerakan saldo tunggakan per bulan: saldo awal, bertambah, berkurang, saldo akhir (semua, AMR, Non-AMR).');
  baris('Data', `Seluruh baris data tunggakan ${tahun} dari aplikasi (${formatAngka(semuaBaris.length)} baris), diurutkan berdasarkan Idpel lalu periode.`);
  rk++;
  wsK.sel(`A${rk++}`, 'DEFINISI', S.bagian);
  baris('Tunggakan', 'Rekening pelanggan pascabayar yang belum dibayar pada posisi akhir bulan (file DETAIL DATA TUNGGAKAN).');
  baris('Tagihan', 'Kolom RPTAG (RPPTL + RPBPJU + RPPPN + RPMAT + TAGSUS), tidak termasuk biaya keterlambatan.');
  baris('Biaya keterlambatan', 'Kolom RPBK.');
  baris('Golongan AMR / Non-AMR', `AMR bila ${kriteriaAmr.length ? kriteriaAmr.join(', atau ') : 'memenuhi kriteria di menu Pengaturan'}; selain itu Non-AMR.`);
  baris('Lembar', 'Jumlah rekening yang belum dibayar (lama tunggakan dalam bulan).');
  baris('Frekuensi menunggak', `Berapa bulan (dari data ${tahun} yang tersedia) pelanggan muncul di data tunggakan. Kronis = ≥ ${kMin} bulan (menu Pengaturan).`);
  baris('Wilayah / Kecamatan', 'Dari file lokasi pelanggan (menu Kelola Data). Bila tidak ada, diperkirakan dari alamat/gardu; bila tetap tidak diketahui ditulis "Tidak tersedia" atau nama daerah dari alamat.');
  rk++;
  wsK.sel(`A${rk++}`, 'SUMBER DATA', S.bagian);
  baris('Periode', `${periodeTeks} (${P.length} bulan: ${P.map((p) => labelPeriode(p)).join(', ')}).`);
  if (bulanKosong.length) baris('Bulan tanpa data', bulanKosong.join(', '));
  baris('Jumlah baris', `${formatAngka(semuaBaris.length)} baris data, ${formatAngka(nPel)} pelanggan unik.`);
  baris('Filter', ringkasanFilter || 'Tanpa filter (seluruh data).');
  baris('KCIC', tanpaKcic ? `Dikecualikan. ${teksKcic}` : 'Termasuk (pelanggan KCIC ikut dihitung).');
  baris('Dibuat', `${new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })} dari aplikasi ${APP_INFO.nama} — ${APP_INFO.unit}.`);
  rk++;
  wsK.sel(`A${rk++}`, 'PERHATIAN', S.bagian);
  baris('Rumus', 'Tabel di sheet Ringkasan, Rincian, dan kolom % di Pelanggan Terbesar berisi rumus yang merujuk ke sheet Data dan Daftar Pelanggan. Jangan menghapus atau memindah kolom di kedua sheet tersebut.');
  rk++;
  wsK.sel(`A${rk++}`, 'RINGKASAN SALDO', S.bagian);
  ['Kelompok', 'Saldo Awal Tahun (Rp)', 'Keterangan', 'Saldo Akhir (Rp)'].forEach((t, j) => wsK.sel(`${kolomHuruf(j)}${rk}`, t, S.head));
  rk++;
  ringkasSaldo.forEach((s) => {
    wsK.sel(`A${rk}`, s.label, S.teks);
    wsK.sel(`B${rk}`, s.awal, S.angka);
    wsK.sel(`C${rk}`, s.awal ? `Perubahan ${formatPersen((s.akhir / s.awal - 1) * 100)} sampai ${namaAkhir}` : `Saldo awal tahun tidak tersedia; posisi ${namaAkhir}`, S.teks);
    wsK.sel(`D${rk}`, s.akhir, S.angka);
    rk++;
  });

  // filter tersembunyi (wajib untuk autoFilter di Excel)
  const idx = (ws) => wb.lembar.indexOf(ws);
  wb.namaTerdefinisi.push({ nama: '_xlnm._FilterDatabase', lokal: idx(ws5), sembunyi: true, ref: `'Daftar Pelanggan'!$A$6:$O$${6 + Math.max(nPel, 1)}` });
  wb.namaTerdefinisi.push({ nama: '_xlnm._FilterDatabase', lokal: idx(wsD), sembunyi: true, ref: `Data!$A$1:$R$${N}` });
  wb.namaTerdefinisi.sort((a, b) => a.lokal - b.lokal);

  const blob = await wb.keBlob(onProgres);
  const namaFile = `Laporan_Tunggakan_AMR_vs_Non-AMR_${tahun}${tanpaKcic ? '_tanpa_KCIC' : ''}${ringkasanFilter ? '_filter' : ''}.xlsx`;
  return { blob, namaFile, info: { baris: semuaBaris.length, pelanggan: nPel, bulan: P.length, periodeTeks } };
}

// ------------------------------------------------------------------
//  Kalimat "hal yang perlu diperhatikan" (otomatis dari data)
// ------------------------------------------------------------------
function buatSorotan({ P, perBulan, daftarPelanggan, barisAkhir, namaAkhir, settings, tahun }) {
  const out = [];
  const bAwal = +P[0].slice(4);
  const bAkhir = +P[P.length - 1].slice(4);
  const tot = (b) => perBulan[b].amr.tag + perBulan[b].non.tag;
  const a = perBulan[bAkhir].amr;
  const n = perBulan[bAkhir].non;
  const totAkhir = a.tag + n.tag;
  if (P.length > 1) {
    const awal = tot(bAwal);
    const ubah = awal ? (totAkhir / awal - 1) * 100 : 0;
    out.push(
      `Tagihan tunggakan ${ubah >= 0 ? 'naik' : 'turun'} ${formatPersen(Math.abs(ubah))}, dari ${formatRupiah(awal)} pada ${NAMA_BULAN[bAwal - 1]} menjadi ${formatRupiah(
        totAkhir
      )} pada ${namaAkhir}. Porsi AMR ${formatPersen(pctAman(a.tag, totAkhir) * 100)} (${formatAngka(a.plg)} pelanggan) dan Non-AMR ${formatPersen(
        pctAman(n.tag, totAkhir) * 100
      )} (${formatAngka(n.plg)} pelanggan).`
    );
    const ada = P.map((p) => +p.slice(4));
    const maks = ada.reduce((m, b) => (tot(b) > tot(m) ? b : m), ada[0]);
    const min = ada.reduce((m, b) => (tot(b) < tot(m) ? b : m), ada[0]);
    out.push(
      `Tagihan tertinggi terjadi pada ${NAMA_BULAN[maks - 1]} (${formatRupiahSingkat(tot(maks))}) dan terendah pada ${NAMA_BULAN[min - 1]} (${formatRupiahSingkat(tot(min))}).`
    );
  } else {
    out.push(
      `Posisi ${namaAkhir}: tagihan tunggakan ${formatRupiah(totAkhir)}; AMR ${formatPersen(pctAman(a.tag, totAkhir) * 100)} (${formatAngka(a.plg)} pelanggan) dan Non-AMR ${formatPersen(
        pctAman(n.tag, totAkhir) * 100
      )} (${formatAngka(n.plg)} pelanggan).`
    );
  }
  const kMin = settings.kronisMinBulan || 6;
  const kronis = daftarPelanggan.filter((x) => x.bulan.length >= kMin);
  if (P.length >= kMin) {
    const kA = kronis.filter((x) => x.akhir.amr).length;
    out.push(
      `Sebanyak ${formatAngka(kronis.length)} pelanggan menunggak ${kMin} bulan atau lebih selama ${tahun} (${formatAngka(kA)} AMR, ${formatAngka(
        kronis.length - kA
      )} Non-AMR); rincian pada sheet Rincian bagian G dan sheet Daftar Pelanggan.`
    );
  } else {
    const selalu = daftarPelanggan.filter((x) => x.bulan.length === P.length).length;
    out.push(`Sebanyak ${formatAngka(selalu)} pelanggan menunggak pada setiap bulan yang tersedia (${P.length} bulan); rincian pada sheet Rincian bagian G.`);
  }
  const besar = barisAkhir.filter((r) => r.rptag >= (settings.rpBesarMin || 10000000));
  if (besar.length) {
    const rp = besar.reduce((s, r) => s + r.rptag, 0);
    out.push(
      `${formatAngka(besar.length)} pelanggan memiliki tunggakan ≥ ${formatRupiahSingkat(settings.rpBesarMin || 10000000)} dengan total ${formatRupiah(rp)} (${formatPersen(
        pctAman(rp, totAkhir) * 100
      )} dari tagihan ${namaAkhir}); lihat sheet Pelanggan Terbesar.`
    );
  }
  return out;
}
