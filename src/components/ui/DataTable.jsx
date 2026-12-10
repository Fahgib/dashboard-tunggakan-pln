import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, FileSpreadsheet, Printer, Search } from 'lucide-react';
import { exportKeExcel } from '../../utils/excelParser.js';
import { cetakTabel } from '../../utils/exporter.js';
import { formatAngka } from '../../utils/format.js';
import { useData } from '../../context/DataContext.jsx';

/**
 * Tabel serbaguna: cari, urutkan, halaman, ekspor Excel, cetak.
 *
 * columns: [{
 *   key, label, align?: 'right'|'center',
 *   render?: (row) => node,          // tampilan di layar
 *   value?: (row) => any,            // nilai untuk urut/ekspor/cetak (default row[key])
 *   sortable?: boolean, export?: boolean, print?: boolean,
 *   hidden?: boolean                 // tidak tampil di layar, tetapi ikut ekspor/cetak
 * }]
 */
export default function DataTable({
  columns,
  rows,
  pageSize = 15,
  searchKeys = ['idpel', 'nama', 'alamat'],
  searchPlaceholder = 'Cari IDPEL, nama, alamat…',
  defaultSort,
  onRowClick,
  rowClassName,
  toolbar,
  exportName,
  printTitle,
  printSubtitle,
  footer,
  emptyText = 'Tidak ada data yang cocok.'
}) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(defaultSort || null); // {key, dir}
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(pageSize);

  useEffect(() => setPage(0), [q, rows, size]);

  const visible = columns.filter((c) => !c.hidden);
  const colMap = useMemo(() => Object.fromEntries(columns.map((c) => [c.key, c])), [columns]);
  const val = (c, r) => (c.value ? c.value(r) : r[c.key]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    let out = rows;
    if (s) out = rows.filter((r) => searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(s)));
    if (sort && colMap[sort.key]) {
      const c = colMap[sort.key];
      out = [...out].sort((a, b) => {
        const x = val(c, a);
        const y = val(c, b);
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'id');
        return sort.dir === 'asc' ? cmp : -cmp;
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, sort, colMap]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const view = filtered.slice(page * size, page * size + size);

  const toggleSort = (c) => {
    if (c.sortable === false) return;
    setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: 'desc' }));
  };

  const { ringkasanFilter } = useData();

  const ekspor = () => {
    const cols = columns.filter((c) => c.export !== false && c.label);
    const data = filtered.map((r, i) => {
      const o = { No: i + 1 };
      cols.forEach((c) => (o[c.label] = c.exportValue ? c.exportValue(r) : val(c, r)));
      return o;
    });
    const sheets = [{ nama: 'Data', data }];
    if (ringkasanFilter) sheets.push({ nama: 'Keterangan', data: [{ Keterangan: 'Filter yang dipakai', Isi: ringkasanFilter }, { Keterangan: 'Jumlah baris', Isi: data.length }] });
    exportKeExcel(exportName || 'data', sheets);
  };

  const cetak = () => {
    const cols = columns.filter((c) => c.print !== false && c.label);
    cetakTabel({
      judul: printTitle || exportName || 'Daftar',
      subjudul: `${printSubtitle ? printSubtitle + ' · ' : ''}${formatAngka(filtered.length)} baris${ringkasanFilter ? ` · Filter: ${ringkasanFilter}` : ''}`,
      kolom: [{ key: '__no', label: 'No' }, ...cols.map((c) => ({ key: c.key, label: c.label, align: c.align }))],
      data: filtered.map((r) => Object.fromEntries(cols.map((c) => [c.key, c.printValue ? c.printValue(r) : val(c, r)])))
    });
  };

  return (
    <div>
      <div className="dt-tools no-print">
        <div className="search-box">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label="Cari di tabel" />
        </div>
        {toolbar}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {exportName && (
            <button className="btn btn-ghost btn-sm" onClick={ekspor} title="Unduh tabel ini sebagai Excel">
              <FileSpreadsheet size={15} /> Excel
            </button>
          )}
          {(printTitle || exportName) && (
            <button className="btn btn-ghost btn-sm" onClick={cetak} title="Cetak / simpan PDF">
              <Printer size={15} /> Cetak
            </button>
          )}
        </div>
      </div>
      <div className="table-wrap">
        <table className="dt">
          <thead>
            <tr>
              {visible.map((c) => (
                <th
                  key={c.key}
                  className={`${c.align || ''} ${c.sortable === false ? 'nosort' : ''} ${sort?.key === c.key ? 'sorted' : ''}`}
                  onClick={() => toggleSort(c)}
                  aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {c.label}
                  {c.sortable !== false && c.label && (
                    <span className="sort-ind">{sort?.key === c.key ? (sort.dir === 'asc' ? '↑' : '↓') : <ArrowDownUp size={11} />}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((r, i) => (
              <tr
                key={(r.idpel || '') + (r.key || '') + i}
                className={`${onRowClick ? 'click' : ''} ${rowClassName ? rowClassName(r) : ''}`}
                onClick={onRowClick ? (e) => !e.target.closest('select,button,input,a,textarea') && onRowClick(r) : undefined}
              >
                {visible.map((c) => (
                  <td key={c.key} className={c.align || ''}>
                    {c.key === '__no' ? page * size + i + 1 : c.render ? c.render(r) : val(c, r)}
                  </td>
                ))}
              </tr>
            ))}
            {!view.length && (
              <tr>
                <td colSpan={visible.length} className="center muted" style={{ padding: 40 }}>
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
          {footer && <tfoot>{footer}</tfoot>}
        </table>
      </div>
      <div className="dt-foot no-print">
        <span>
          {filtered.length
            ? `Menampilkan ${formatAngka(page * size + 1)}–${formatAngka(Math.min(filtered.length, (page + 1) * size))} dari ${formatAngka(filtered.length)}`
            : '0 baris'}
        </span>
        <select className="mini" value={size} onChange={(e) => setSize(+e.target.value)} aria-label="Baris per halaman">
          {[...new Set([10, 15, 25, 50, 100, pageSize])].sort((a, b) => a - b).map((n) => (
            <option key={n} value={n}>
              {n} / halaman
            </option>
          ))}
        </select>
        <div className="pager">
          <button className="btn btn-ghost btn-icon" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Sebelumnya">
            <ChevronLeft size={16} />
          </button>
          <span className="num">
            {page + 1} / {pages}
          </span>
          <button className="btn btn-ghost btn-icon" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Berikutnya">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
