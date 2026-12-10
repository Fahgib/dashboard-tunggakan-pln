import { zip as zipAsync, zipSync, strToU8 } from 'fflate';

// =====================================================================
//  PENULIS FILE EXCEL (.xlsx) SEDERHANA
//  Pustaka `xlsx` versi gratis tidak bisa menulis gaya (warna, garis,
//  huruf tebal) maupun grafik. File ini menulis .xlsx langsung (format
//  Office Open XML) sehingga bisa memakai:
//   - gaya sel (huruf, isian warna, garis, rata, format angka)
//   - gabung sel, lebar kolom, tinggi baris, bekukan panel, filter
//   - rumus beserta nilai hasilnya
//   - grafik asli Excel (batang tegak / mendatar, garis)
//  Data besar ditulis bertahap supaya browser tidak macet.
// =====================================================================

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
const NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_XDR = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

// eslint-disable-next-line no-control-regex
const KARAKTER_TERLARANG = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
export function esc(s) {
  return String(s)
    .replace(KARAKTER_TERLARANG, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 0 -> A, 25 -> Z, 26 -> AA */
export function kolomHuruf(i) {
  let s = '';
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** "C7" -> { r: 7, c: 2 } (baris mulai 1, kolom mulai 0) */
export function uraiRef(ref) {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) throw new Error(`Alamat sel tidak valid: ${ref}`);
  let c = 0;
  for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return { r: +m[2], c: c - 1 };
}

const angkaXml = (n) => (Number.isInteger(n) ? String(n) : String(+n.toPrecision(15)));

// ------------------------------------------------------------------
//  Gaya sel
//  spec = { font: { b, i, sz, color }, fill: 'D9D9D9', border: 'thin' | 'total',
//           align: { h, v, wrap, indent }, numFmt: '#,##0' }
// ------------------------------------------------------------------
class BukuGaya {
  constructor(fontDasar = { name: 'Arial', sz: 10 }) {
    this.fontDasar = fontDasar;
    this.fonts = [this.#fontXml({})];
    this.fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    this.numFmts = [];
    this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    this.cache = new Map();
    this.idx = { font: new Map([[this.fonts[0], 0]]), fill: new Map(), border: new Map([[this.borders[0], 0]]), fmt: new Map() };
  }

  #fontXml(f) {
    const sz = f.sz || this.fontDasar.sz;
    const warna = (f.color || '000000').replace('#', '').toUpperCase();
    return `<font>${f.b ? '<b/>' : ''}${f.i ? '<i/>' : ''}${f.u ? '<u/>' : ''}<sz val="${sz}"/><color rgb="FF${warna}"/><name val="${esc(
      f.name || this.fontDasar.name
    )}"/><family val="2"/></font>`;
  }

  #ambil(jenis, daftar, xml) {
    const peta = this.idx[jenis];
    if (peta.has(xml)) return peta.get(xml);
    daftar.push(xml);
    peta.set(xml, daftar.length - 1);
    return daftar.length - 1;
  }

  id(spec) {
    if (!spec) return 0;
    if (typeof spec === 'number') return spec;
    const key = JSON.stringify(spec);
    if (this.cache.has(key)) return this.cache.get(key);

    const fontId = this.#ambil('font', this.fonts, this.#fontXml(spec.font || {}));
    let fillId = 0;
    if (spec.fill) {
      const w = spec.fill.replace('#', '').toUpperCase();
      fillId = this.#ambil('fill', this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${w}"/><bgColor indexed="64"/></patternFill></fill>`);
    }
    let borderId = 0;
    if (spec.border) {
      const t = (s) => (s ? `<${s.tag} style="${s.style}"><color indexed="64"/></${s.tag}>` : '');
      const atas = spec.border === 'total' ? 'double' : 'thin';
      const xml = `<border>${t({ tag: 'left', style: 'thin' })}${t({ tag: 'right', style: 'thin' })}${t({ tag: 'top', style: atas })}${t({
        tag: 'bottom',
        style: 'thin'
      })}<diagonal/></border>`;
      borderId = this.#ambil('border', this.borders, xml);
    }
    let numFmtId = 0;
    if (spec.numFmt && spec.numFmt !== 'General') {
      if (spec.numFmt === '@') numFmtId = 49;
      else if (this.idx.fmt.has(spec.numFmt)) numFmtId = this.idx.fmt.get(spec.numFmt);
      else {
        numFmtId = 164 + this.numFmts.length;
        this.numFmts.push(`<numFmt numFmtId="${numFmtId}" formatCode="${esc(spec.numFmt)}"/>`);
        this.idx.fmt.set(spec.numFmt, numFmtId);
      }
    }
    const a = spec.align;
    const alignXml = a
      ? `<alignment${a.h ? ` horizontal="${a.h}"` : ''}${a.v ? ` vertical="${a.v}"` : ''}${a.wrap ? ' wrapText="1"' : ''}${
          a.indent ? ` indent="${a.indent}"` : ''
        }/>`
      : '';
    const xf = `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0"${numFmtId ? ' applyNumberFormat="1"' : ''}${
      fontId ? ' applyFont="1"' : ''
    }${fillId ? ' applyFill="1"' : ''}${borderId ? ' applyBorder="1"' : ''}${alignXml ? ' applyAlignment="1">' + alignXml + '</xf>' : '/>'}`;
    this.xfs.push(xf);
    const id = this.xfs.length - 1;
    this.cache.set(key, id);
    return id;
  }

  xml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${NS}">${this.numFmts.length ? `<numFmts count="${this.numFmts.length}">${this.numFmts.join('')}</numFmts>` : ''}<fonts count="${
      this.fonts.length
    }">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join(
      ''
    )}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join(
      ''
    )}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

// ------------------------------------------------------------------
//  Lembar kerja
// ------------------------------------------------------------------
export class Lembar {
  constructor(wb, nama, opsi = {}) {
    this.wb = wb;
    this.nama = nama;
    this.opsi = { gridLines: true, landscape: true, fitWidth: true, ...opsi };
    this.rows = [];
    this.lebar = [];
    this.gabung = [];
    this.grafik = [];
    this.maxC = 0;
    this.maxR = 0;
  }

  #baris(r) {
    if (!this.rows[r]) this.rows[r] = { c: [] };
    if (r > this.maxR) this.maxR = r;
    return this.rows[r];
  }

  /** Isi satu sel. nilai: angka | teks | { f: 'SUM(A1:A3)', v: hasil } | null */
  sel(ref, nilai, gaya) {
    const { r, c } = typeof ref === 'string' ? uraiRef(ref) : ref;
    const row = this.#baris(r);
    row.c[c] = { v: nilai, s: this.wb.gaya.id(gaya) };
    if (c + 1 > this.maxC) this.maxC = c + 1;
    return this;
  }

  /** Beri gaya ke rentang (mis. sel gabungan supaya garisnya lengkap) tanpa menimpa nilai. */
  gayaRentang(rentang, gaya) {
    const [a, b] = rentang.split(':');
    const p = uraiRef(a);
    const q = uraiRef(b || a);
    const s = this.wb.gaya.id(gaya);
    for (let r = p.r; r <= q.r; r++) {
      const row = this.#baris(r);
      for (let c = p.c; c <= q.c; c++) {
        if (row.c[c]) row.c[c].s = s;
        else row.c[c] = { v: null, s };
        if (c + 1 > this.maxC) this.maxC = c + 1;
      }
    }
    return this;
  }

  /** Baris data cepat (untuk ribuan baris): nilai[] dan id gaya[] yang dipakai bersama. */
  barisData(r, nilai, idGaya) {
    const row = this.#baris(r);
    row.vals = nilai;
    row.st = idGaya;
    if (nilai.length > this.maxC) this.maxC = nilai.length;
  }

  gabungSel(rentang, nilai, gaya) {
    this.gabung.push(rentang);
    if (gaya !== undefined) this.gayaRentang(rentang, gaya);
    if (nilai !== undefined) this.sel(rentang.split(':')[0], nilai, gaya);
    return this;
  }

  tinggi(r, h) {
    this.#baris(r).h = h;
    return this;
  }

  kolom(lebar) {
    this.lebar = lebar;
    return this;
  }

  tambahGrafik(g) {
    this.grafik.push(g);
    return this;
  }

  // ---------- XML ----------
  #selXml(r, c, v, s) {
    const ref = kolomHuruf(c) + r;
    const sa = s ? ` s="${s}"` : '';
    if (v === null || v === undefined || v === '') return s ? `<c r="${ref}"${sa}/>` : '';
    if (typeof v === 'number') return Number.isFinite(v) ? `<c r="${ref}"${sa}><v>${angkaXml(v)}</v></c>` : `<c r="${ref}"${sa}/>`;
    if (typeof v === 'object' && v.f !== undefined) {
      const hasil = v.v;
      if (typeof hasil === 'string') return `<c r="${ref}"${sa} t="str"><f>${esc(v.f)}</f><v>${esc(hasil)}</v></c>`;
      if (typeof hasil === 'number' && Number.isFinite(hasil)) return `<c r="${ref}"${sa}><f>${esc(v.f)}</f><v>${angkaXml(hasil)}</v></c>`;
      return `<c r="${ref}"${sa}><f>${esc(v.f)}</f></c>`;
    }
    return `<c r="${ref}"${sa} t="s"><v>${this.wb.sst(String(v))}</v></c>`;
  }

  #barisXml(r, row) {
    let isi = '';
    if (row.vals) {
      for (let c = 0; c < row.vals.length; c++) isi += this.#selXml(r, c, row.vals[c], row.st[c]);
    } else {
      for (let c = 0; c < row.c.length; c++) {
        const x = row.c[c];
        if (x) isi += this.#selXml(r, c, x.v, x.s);
      }
    }
    const h = row.h ? ` ht="${row.h}" customHeight="1"` : '';
    if (!isi && !h) return '';
    return `<row r="${r}"${h}>${isi}</row>`;
  }

  kepalaXml(idDrawing) {
    const o = this.opsi;
    const dim = `A1:${kolomHuruf(Math.max(this.maxC, 1) - 1)}${Math.max(this.maxR, 1)}`;
    let pane = '';
    if (o.freeze) {
      const { r, c } = uraiRef(o.freeze);
      const xs = c;
      const ys = r - 1;
      const aktif = xs && ys ? 'bottomRight' : ys ? 'bottomLeft' : 'topRight';
      pane = `<pane${xs ? ` xSplit="${xs}"` : ''}${ys ? ` ySplit="${ys}"` : ''} topLeftCell="${o.freeze}" activePane="${aktif}" state="frozen"/><selection pane="${aktif}" activeCell="${o.freeze}" sqref="${o.freeze}"/>`;
    }
    const cols = this.lebar.length
      ? `<cols>${this.lebar.map((w, i) => (w ? `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>` : '')).join('')}</cols>`
      : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${NS}" xmlns:r="${NS_R}"><sheetPr>${o.fitWidth ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr><dimension ref="${dim}"/><sheetViews><sheetView${
      o.gridLines ? '' : ' showGridLines="0"'
    }${o.aktif ? ' tabSelected="1"' : ''} zoomScale="${o.zoom || 100}" zoomScaleNormal="${o.zoom || 100}" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="13.2"/>${cols}<sheetData>`;
  }

  ekorXml(idDrawing) {
    const o = this.opsi;
    let s = '</sheetData>';
    if (o.autoFilter) s += `<autoFilter ref="${o.autoFilter}"/>`;
    if (this.gabung.length) s += `<mergeCells count="${this.gabung.length}">${this.gabung.map((g) => `<mergeCell ref="${g}"/>`).join('')}</mergeCells>`;
    s += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>';
    s += `<pageSetup paperSize="9" orientation="${o.landscape ? 'landscape' : 'portrait'}"${o.fitWidth ? ' fitToWidth="1" fitToHeight="0"' : ''}/>`;
    if (idDrawing) s += `<drawing r:id="rId1"/>`;
    return `${s}</worksheet>`;
  }

  /** Hasilkan XML bertahap (generator) supaya data besar tidak sekaligus di memori. */
  *potonganXml(idDrawing, ukuran = 3000) {
    yield this.kepalaXml(idDrawing);
    let buf = [];
    for (let r = 1; r <= this.maxR; r++) {
      const row = this.rows[r];
      if (!row) continue;
      const x = this.#barisXml(r, row);
      if (x) buf.push(x);
      if (buf.length >= ukuran) {
        yield buf.join('');
        buf = [];
      }
    }
    if (buf.length) yield buf.join('');
    yield this.ekorXml(idDrawing);
  }
}

// ------------------------------------------------------------------
//  Grafik (DrawingML chart)
//  g = { jenis: 'kolom' | 'batang' | 'garis', susun: true|false, judul, judulY, formatY,
//        kategori: { ref: "'Ringkasan'!$B$9:$B$20", nilai: ['Januari', …] },
//        seri: [{ nama, ref, nilai: [..], warna: '1D5BD8' }],
//        label: true|false, formatLabel, posisi: { kol, baris, lebar, tinggi } (lebar/tinggi dalam cm) }
// ------------------------------------------------------------------
const teksRich = (teks, sz, b) =>
  `<c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b ? 1 : 0}"><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:r><a:rPr lang="id-ID" sz="${sz}" b="${
    b ? 1 : 0
  }"><a:latin typeface="Arial"/></a:rPr><a:t>${esc(teks)}</a:t></a:r></a:p></c:rich></c:tx>`;
const txPr = (sz, warna = '404040') =>
  `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="0"><a:solidFill><a:srgbClr val="${warna}"/></a:solidFill><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:endParaRPr lang="id-ID"/></a:p></c:txPr>`;

function cacheTeks(nilai) {
  return `<c:strCache><c:ptCount val="${nilai.length}"/>${nilai.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('')}</c:strCache>`;
}
function cacheAngka(nilai, fmt = 'General') {
  return `<c:numCache><c:formatCode>${esc(fmt)}</c:formatCode><c:ptCount val="${nilai.length}"/>${nilai
    .map((v, i) => (Number.isFinite(v) ? `<c:pt idx="${i}"><c:v>${angkaXml(v)}</c:v></c:pt>` : ''))
    .join('')}</c:numCache>`;
}

export function grafikXml(g) {
  const garis = g.jenis === 'garis';
  const mendatar = g.jenis === 'batang';
  const seri = g.seri
    .map((s, i) => {
      const warna = (s.warna || '1D5BD8').replace('#', '').toUpperCase();
      const sp = garis
        ? `<c:spPr><a:ln w="28575" cap="rnd"><a:solidFill><a:srgbClr val="${warna}"/></a:solidFill><a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr><a:solidFill><a:srgbClr val="${warna}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:marker>`
        : `<c:spPr><a:solidFill><a:srgbClr val="${warna}"/></a:solidFill><a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr><c:invertIfNegative val="0"/>`;
      const lbl = g.label
        ? `<c:dLbls><c:numFmt formatCode="${esc(g.formatLabel || g.formatY || 'General')}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${txPr(
            800,
            '262626'
          )}${g.susun ? '' : `<c:dLblPos val="${garis ? 't' : 'outEnd'}"/>`}<c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`
        : '';
      return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(s.nama)}</c:v></c:tx>${sp}${lbl}<c:cat><c:strRef><c:f>${esc(g.kategori.ref)}</c:f>${cacheTeks(
        g.kategori.nilai
      )}</c:strRef></c:cat><c:val><c:numRef><c:f>${esc(s.ref)}</c:f>${cacheAngka(s.nilai)}</c:numRef></c:val>${garis ? '<c:smooth val="0"/>' : ''}</c:ser>`;
    })
    .join('');

  const plot = garis
    ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${seri}<c:marker val="1"/><c:axId val="500"/><c:axId val="600"/></c:lineChart>`
    : `<c:barChart><c:barDir val="${mendatar ? 'bar' : 'col'}"/><c:grouping val="${g.susun ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${seri}<c:gapWidth val="${
        g.celah ?? 60
      }"/>${g.susun ? '<c:overlap val="100"/>' : ''}<c:axId val="500"/><c:axId val="600"/></c:barChart>`;

  const garisAbu = '<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="BFBFBF"/></a:solidFill></a:ln></c:spPr>';
  const catAx = `<c:catAx><c:axId val="500"/><c:scaling><c:orientation val="${mendatar ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${
    mendatar ? 'l' : 'b'
  }"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${garisAbu}${txPr(
    800
  )}<c:crossAx val="600"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`;
  const valAx = `<c:valAx><c:axId val="600"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${
    mendatar ? 'b' : 'l'
  }"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E3E3E3"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>${
    g.judulY ? `<c:title>${teksRich(g.judulY, 900, false)}<c:overlay val="0"/></c:title>` : ''
  }<c:numFmt formatCode="${esc(g.formatY || 'General')}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txPr(
    800
  )}<c:crossAx val="500"/><c:crosses val="${mendatar ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`;

  const legenda =
    g.seri.length > 1 || g.legenda ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${txPr(900)}</c:legend>` : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="${NS_C}" xmlns:a="${NS_A}" xmlns:r="${NS_R}"><c:roundedCorners val="0"/><c:chart><c:title>${teksRich(
    g.judul,
    1100,
    true
  )}<c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}${catAx}${valAx}<c:spPr><a:noFill/></c:spPr></c:plotArea>${legenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr>${txPr(
    900
  )}</c:chartSpace>`;
}

const CM = 360000; // EMU per cm

function drawingXml(daftar, nomorAwal) {
  const anchor = daftar
    .map((g, i) => {
      const p = g.posisi;
      return `<xdr:oneCellAnchor><xdr:from><xdr:col>${p.kol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${p.baris}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${Math.round(
        p.lebar * CM
      )}" cy="${Math.round(p.tinggi * CM)}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${nomorAwal + i + 1}" name="Grafik ${
        i + 1
      }"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS_C}"><c:chart xmlns:c="${NS_C}" r:id="rId${
        i + 1
      }"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="${NS_XDR}" xmlns:a="${NS_A}" xmlns:r="${NS_R}">${anchor}</xdr:wsDr>`;
}

// ------------------------------------------------------------------
//  Buku kerja
// ------------------------------------------------------------------
export class BukuKerja {
  constructor(opsi = {}) {
    this.gaya = new BukuGaya(opsi.font);
    this.lembar = [];
    this.sstPeta = new Map();
    this.sstDaftar = [];
    this.judul = opsi.judul || '';
    this.pembuat = opsi.pembuat || '';
    this.namaTerdefinisi = [];
  }

  tambahLembar(nama, opsi) {
    const ws = new Lembar(this, nama, opsi);
    this.lembar.push(ws);
    return ws;
  }

  sst(teks) {
    let i = this.sstPeta.get(teks);
    if (i === undefined) {
      i = this.sstDaftar.length;
      this.sstDaftar.push(teks);
      this.sstPeta.set(teks, i);
    }
    return i;
  }

  /**
   * Tulis ke Blob .xlsx. onProgres(0..1) dipanggil berkala; proses memberi jeda ke browser
   * supaya tampilan tetap bisa diperbarui.
   */
  async keBlob(onProgres) {
    const files = {};
    const tulis = (nama, teks) => {
      files[nama] = strToU8(teks);
    };
    const gabungU8 = (daftar) => {
      const total = daftar.reduce((a, x) => a + x.length, 0);
      const out = new Uint8Array(total);
      let o = 0;
      for (const x of daftar) {
        out.set(x, o);
        o += x.length;
      }
      return out;
    };
    const jeda = () => new Promise((r) => setTimeout(r, 0));

    const totalBaris = this.lembar.reduce((a, ws) => a + ws.maxR, 0) || 1;
    let barisSelesai = 0;

    const ctOverride = [];
    let nomorChart = 0;
    let nomorDrawing = 0;

    for (let i = 0; i < this.lembar.length; i++) {
      const ws = this.lembar[i];
      const n = i + 1;
      let idDrawing = 0;
      if (ws.grafik.length) {
        nomorDrawing++;
        idDrawing = nomorDrawing;
        const relsChart = ws.grafik
          .map((g, k) => {
            nomorChart++;
            tulis(`xl/charts/chart${nomorChart}.xml`, grafikXml(g));
            ctOverride.push(`<Override PartName="/xl/charts/chart${nomorChart}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
            return `<Relationship Id="rId${k + 1}" Type="${REL}/chart" Target="../charts/chart${nomorChart}.xml"/>`;
          })
          .join('');
        tulis(`xl/drawings/drawing${idDrawing}.xml`, drawingXml(ws.grafik, 0));
        tulis(`xl/drawings/_rels/drawing${idDrawing}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${NS_PR}">${relsChart}</Relationships>`);
        ctOverride.push(`<Override PartName="/xl/drawings/drawing${idDrawing}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
        tulis(
          `xl/worksheets/_rels/sheet${n}.xml.rels`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing${idDrawing}.xml"/></Relationships>`
        );
      }

      const bagian = [];
      let terakhir = 0;
      for (const teks of ws.potonganXml(idDrawing)) {
        bagian.push(strToU8(teks));
        const m = /<row r="(\d+)"[^>]*>(?!.*<row r=")/s.exec(teks.slice(-4000));
        if (m) {
          const r = +m[1];
          barisSelesai += r - terakhir;
          terakhir = r;
          if (onProgres) onProgres(Math.min(0.85, (0.85 * barisSelesai) / totalBaris));
          await jeda();
        }
      }
      files[`xl/worksheets/sheet${n}.xml`] = gabungU8(bagian);
      barisSelesai += ws.maxR - terakhir;
      ctOverride.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    }

    // shared strings (setelah semua lembar, karena teks dikumpulkan saat menulis lembar)
    {
      const bagian = [strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="${NS}" count="${this.sstDaftar.length}" uniqueCount="${this.sstDaftar.length}">`)];
      const UK = 20000;
      for (let i = 0; i < this.sstDaftar.length; i += UK) {
        bagian.push(
          strToU8(
            this.sstDaftar
              .slice(i, i + UK)
              .map((t) => `<si><t xml:space="preserve">${esc(t)}</t></si>`)
              .join('')
          )
        );
      }
      bagian.push(strToU8('</sst>'));
      files['xl/sharedStrings.xml'] = gabungU8(bagian);
    }

    tulis('xl/styles.xml', this.gaya.xml());

    const sheetsXml = this.lembar.map((ws, i) => `<sheet name="${esc(ws.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
    const dn = this.namaTerdefinisi.length
      ? `<definedNames>${this.namaTerdefinisi.map((d) => `<definedName name="${d.nama}"${d.lokal !== undefined ? ` localSheetId="${d.lokal}"` : ''}${d.sembunyi ? ' hidden="1"' : ''}>${esc(d.ref)}</definedName>`).join('')}</definedNames>`
      : '';
    tulis(
      'xl/workbook.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="${NS}" xmlns:r="${NS_R}"><workbookPr/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="15000" activeTab="0"/></bookViews><sheets>${sheetsXml}</sheets>${dn}<calcPr calcId="191029"/></workbook>`
    );
    const n = this.lembar.length;
    tulis(
      'xl/_rels/workbook.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${NS_PR}">${this.lembar
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join('')}<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`
    );
    const sekarang = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    tulis(
      'docProps/core.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(
        this.judul
      )}</dc:title><dc:creator>${esc(this.pembuat)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${sekarang}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${sekarang}</dcterms:modified></cp:coreProperties>`
    );
    tulis(
      'docProps/app.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>`
    );
    tulis(
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/></Relationships>`
    );
    tulis(
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>${ctOverride.join(
        ''
      )}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`
    );
    if (onProgres) onProgres(0.9);
    await jeda();
    // [Content_Types].xml ditaruh paling depan (beberapa aplikasi memerlukannya)
    const urut = { '[Content_Types].xml': [files['[Content_Types].xml'], { level: 6 }] };
    for (const [k, v] of Object.entries(files)) if (k !== '[Content_Types].xml') urut[k] = [v, { level: 6 }];
    let hasil;
    try {
      hasil = await new Promise((res, rej) => zipAsync(urut, { level: 6 }, (err, data) => (err ? rej(err) : res(data))));
    } catch {
      hasil = zipSync(urut, { level: 6 });
    }
    if (onProgres) onProgres(1);
    return new Blob([hasil], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
}

/** Unduh Blob sebagai file. */
export function unduhBlob(blob, namaFile) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
