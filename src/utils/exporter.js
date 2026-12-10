// ---------------------------------------------------------------
//  Cetak tabel, salin teks (WhatsApp), dan unduh grafik sebagai PNG
// ---------------------------------------------------------------

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Buka jendela cetak berisi tabel rapi (bisa disimpan sebagai PDF dari dialog print).
 * @param {{judul:string, subjudul?:string, kolom:{label:string, key:string, align?:string}[], data:object[], catatan?:string}} opt
 */
export function cetakTabel({ judul, subjudul = '', kolom, data, catatan = '' }) {
  const w = window.open('', '_blank');
  if (!w) {
    alert('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.');
    return;
  }
  const head = kolom.map((k) => `<th style="text-align:${k.align || 'left'}">${esc(k.label)}</th>`).join('');
  const body = data
    .map(
      (d, i) =>
        `<tr>${kolom
          .map((k) => `<td style="text-align:${k.align || 'left'}">${esc(k.key === '__no' ? i + 1 : d[k.key])}</td>`)
          .join('')}</tr>`
    )
    .join('');
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title>
  <style>
    *{box-sizing:border-box} body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0a0b0d;margin:24px}
    header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0052ff;padding-bottom:10px;margin-bottom:14px}
    h1{font-size:18px;margin:0} p{margin:2px 0;color:#444;font-size:12px}
    table{width:100%;border-collapse:collapse;font-size:11px}
    th{background:#0b1f4b;color:#fff;padding:6px;font-weight:600}
    td{padding:5px 6px;border-bottom:1px solid #dde1e8;vertical-align:top}
    tr:nth-child(even) td{background:#f4f6fa}
    .ttd{margin-top:36px;display:flex;justify-content:space-between;font-size:12px}
    .ttd div{width:220px;text-align:center} .ttd .garis{margin-top:60px;border-top:1px solid #000}
    @page{size:landscape;margin:12mm}
  </style></head><body>
  <header><div><h1>${esc(judul)}</h1><p>${esc(subjudul)}</p></div>
  <p>PLN UP3 Jatinegara · dicetak ${new Date().toLocaleString('id-ID')}</p></header>
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
  ${catatan ? `<p style="margin-top:10px">${esc(catatan)}</p>` : ''}
  <div class="ttd"><div>Petugas Lapangan<div class="garis"></div></div><div>Mengetahui,<div class="garis"></div></div></div>
  <script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
  </body></html>`);
  w.document.close();
}

export async function salinTeks(teks) {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = teks;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/**
 * Unduh grafik (SVG Recharts di dalam elemen) sebagai PNG resolusi tinggi,
 * lengkap dengan judul — siap ditempel ke PowerPoint.
 */
export async function unduhGrafikPng(container, namaFile, judul = '', subjudul = '') {
  // ambil SVG grafik utama (yang terbesar; ikon legenda juga berupa svg kecil)
  const svg = [...(container?.querySelectorAll('svg.recharts-surface') || [])]
    .filter((el) => !el.closest('.recharts-legend-wrapper'))
    .sort((x, y) => y.getBoundingClientRect().width * y.getBoundingClientRect().height - x.getBoundingClientRect().width * x.getBoundingClientRect().height)[0];
  if (!svg) return false;
  const rect = svg.getBoundingClientRect();
  const clone = svg.cloneNode(true);
  // salin style hasil komputasi (warna teks/garis) agar tampil sama di PNG
  const src = svg.querySelectorAll('*');
  const dst = clone.querySelectorAll('*');
  src.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const t = dst[i];
    ['fill', 'stroke', 'font-size', 'font-family', 'font-weight', 'opacity', 'stroke-width', 'stroke-dasharray'].forEach((p) => {
      const v = cs.getPropertyValue(p);
      if (v) t.style.setProperty(p, v);
    });
  });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', rect.width);
  clone.setAttribute('height', rect.height);

  // legenda HTML Recharts tidak ada di dalam SVG -> gambar manual
  const legendItems = [...container.querySelectorAll('.recharts-legend-item')].map((li) => ({
    text: li.textContent,
    color: li.querySelector('path, rect')?.getAttribute('fill') || li.querySelector('path')?.getAttribute('stroke') || '#999'
  }));

  const dark = document.documentElement.dataset.theme === 'dark';
  const scale = 3;
  const padTop = judul ? 64 : 16;
  const padBottom = legendItems.length ? 40 : 16;
  const W = rect.width + 32;
  const H = rect.height + padTop + padBottom;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = dark ? '#111a2e' : '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const ink = dark ? '#eef0f3' : '#0a0b0d';
  const muted = dark ? '#a9b3c7' : '#5b616e';
  if (judul) {
    ctx.fillStyle = ink;
    ctx.font = '700 18px system-ui, Segoe UI, Arial';
    ctx.fillText(judul, 16, 30);
    ctx.fillStyle = muted;
    ctx.font = '400 13px system-ui, Segoe UI, Arial';
    ctx.fillText(subjudul, 16, 50);
  }
  const data = new XMLSerializer().serializeToString(clone);
  const img = new Image();
  const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml;charset=utf-8' }));
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = url;
  });
  ctx.drawImage(img, 16, padTop, rect.width, rect.height);
  URL.revokeObjectURL(url);

  if (legendItems.length) {
    ctx.font = '500 13px system-ui, Segoe UI, Arial';
    let x = 16;
    const y = H - 18;
    legendItems.forEach((l) => {
      ctx.fillStyle = l.color;
      ctx.fillRect(x, y - 10, 12, 12);
      ctx.fillStyle = ink;
      ctx.fillText(l.text, x + 18, y);
      x += 18 + ctx.measureText(l.text).width + 22;
    });
  }

  const a = document.createElement('a');
  a.download = `${namaFile}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
  return true;
}
