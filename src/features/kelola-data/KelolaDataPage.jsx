import { useRef, useState } from 'react';
import { UploadCloud, Trash2, FileSpreadsheet, Save, Download, Upload, AlertTriangle, MapPin, CloudDownload, RefreshCw, ExternalLink, Sheet, Plus, X } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Callout from '../../components/ui/Callout.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { NAMA_BULAN } from '../../config/settings.js';
import { parseWorkbook, parseLokasi, exportKeExcel } from '../../utils/excelParser.js';
import { bacaLokal, tulisLokal } from '../../utils/storage.js';
import { ambilIdSheet, bacaGoogleSheet, bacaDaftarLink, simpanDaftarLink, KEY_GSHEET_AUTO } from '../../utils/googleSheet.js';
import { formatAngka, formatRupiah, labelPeriode } from '../../utils/format.js';

// =====================================================================
//  KELOLA DATA
//  Unggah banyak file Excel sekaligus (mis. Januari–Desember 2025 dan
//  2026). Periode dikenali otomatis dari nama sheet / nama file dan bisa
//  dikoreksi sebelum disimpan.
// =====================================================================

export default function KelolaDataPage({ navigate }) {
  const { periodeData, tambahPeriode, hapusSatuPeriode, kosongkanData, galat, jumlahLokasi, tambahLokasi, hapusLokasi, cekData, sinkron, sinkronGoogleSheet } = useData();
  const lokasiRef = useRef(null);
  // beberapa Google Sheet sekaligus (mis. satu sheet per tahun) untuk perbandingan antar tahun
  const [daftarLink, setDaftarLinkState] = useState(() => {
    const d = bacaDaftarLink();
    return d.length ? d : [{ nama: '', url: '' }];
  });
  const [gsheetAuto, setGsheetAuto] = useState(() => !!bacaLokal(KEY_GSHEET_AUTO, false));
  const toast = useToast();
  const inputRef = useRef(null);
  const backupRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [antrian, setAntrian] = useState([]); // hasil baca yang belum disimpan
  const [proses, setProses] = useState(false);
  const [tahunDefault, setTahunDefault] = useState(new Date().getFullYear());

  const sudahAda = new Set(periodeData.map((p) => p.periode));

  const bacaFile = async (files) => {
    setProses(true);
    const baru = [];
    for (const f of files) {
      if (!/\.(xlsx|xls|xlsm|csv)$/i.test(f.name)) {
        baru.push({ fileName: f.name, error: 'Bukan file Excel' });
        continue;
      }
      try {
        const buf = await f.arrayBuffer();
        const sheets = parseWorkbook(buf, f.name, tahunDefault);
        if (!sheets.length) baru.push({ fileName: f.name, error: 'Kolom IDPEL tidak ditemukan. Pastikan ini file DETAIL DATA TUNGGAKAN.' });
        sheets.forEach((s) => baru.push({ ...s, id: `${f.name}-${s.sheetName}` }));
      } catch (e) {
        baru.push({ fileName: f.name, error: `Gagal dibaca: ${e.message}` });
      }
    }
    setAntrian((a) => [...a, ...baru]);
    setProses(false);
  };

  // ----- Google Sheet: satu spreadsheet gabungan, tiap tab = 1 bulan -----
  const setDaftarLink = (fn) => {
    setDaftarLinkState((prev) => {
      const next = typeof fn === 'function' ? fn(prev) : fn;
      simpanDaftarLink(next.filter((x) => x.url || x.nama));
      return next;
    });
  };
  const ubahLink = (i, patch) => setDaftarLink((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const tambahLink = () => setDaftarLink((d) => [...d, { nama: '', url: '' }]);
  const buangLink = (i) => setDaftarLink((d) => (d.length > 1 ? d.filter((_, j) => j !== i) : [{ nama: '', url: '' }]));

  const linkIsi = daftarLink.filter((x) => x.url);
  const linkSalah = linkIsi.filter((x) => !ambilIdSheet(x.url));

  const cekLink = () => {
    if (!linkIsi.length) {
      toast('Isi minimal satu link Google Sheet', 'error');
      return false;
    }
    if (linkSalah.length) {
      toast(`Link tidak valid: ${linkSalah.map((x) => x.nama || x.url).join(', ')}`, 'error');
      return false;
    }
    return true;
  };

  // Sinkronkan: ambil semua tab dari semua link lalu langsung simpan (bulan yang sama ditimpa)
  const sinkronSekarang = async () => {
    if (!cekLink()) return;
    try {
      const h = await sinkronGoogleSheet(linkIsi);
      toast(`${h.jumlah} bulan diperbarui dari ${linkIsi.length} Google Sheet${h.gagal.length ? ` (${h.gagal.length} link gagal)` : ''}`, h.gagal.length ? 'error' : undefined);
    } catch (e) {
      toast(`Gagal memuat Google Sheet: ${e.message}`, 'error');
    }
  };

  // Periksa dulu: tab dari semua link dimasukkan ke antrian "Periksa sebelum disimpan"
  const muatGsheet = async () => {
    if (!cekLink()) return;
    setProses(true);
    const baru = [];
    for (let i = 0; i < linkIsi.length; i++) {
      const { nama, url } = linkIsi[i];
      try {
        baru.push(...(await bacaGoogleSheet(url, tahunDefault, nama, i)));
      } catch (e) {
        baru.push({ fileName: `Google Sheet ${nama || `link ${i + 1}`}`, id: `gs-${i}-galat`, error: e.message });
      }
    }
    setAntrian((a) => [...a.filter((x) => !String(x.id).startsWith('gs-')), ...baru]);
    toast(`${baru.filter((x) => !x.error).length} tab terbaca dari ${linkIsi.length} Google Sheet`);
    setProses(false);
  };

  const ubahAuto = (v) => {
    setGsheetAuto(v);
    tulisLokal(KEY_GSHEET_AUTO, v);
  };

  // ----- Data lokasi pelanggan (opsional) -----
  const unggahLokasi = async (files) => {
    let semua = [];
    for (const f of files) {
      try {
        semua = semua.concat(parseLokasi(await f.arrayBuffer()));
      } catch (e) {
        toast(`${f.name} gagal dibaca: ${e.message}`, 'error');
      }
    }
    if (!semua.length) {
      toast('Tidak ada baris IDPEL + koordinat/kelurahan/kecamatan yang terbaca', 'error');
      return;
    }
    await tambahLokasi(semua);
    const koord = semua.filter((x) => x.lat && x.lng).length;
    toast(`${semua.length} IDPEL lokasi tersimpan (${koord} dengan koordinat)`);
  };

  const unduhTemplateLokasi = () =>
    exportKeExcel('Template_Lokasi_Pelanggan', [
      {
        nama: 'Lokasi',
        data: [{ IDPEL: '544100039862', LATITUDE: -6.2278, LONGITUDE: 106.8439, KELURAHAN: 'MENTENG DALAM', KECAMATAN: 'TEBET', KOTA: 'JAKARTA SELATAN', KDDK: '' }]
      }
    ]);

  const ubahPeriode = (id, bulan, tahun) => {
    setAntrian((a) =>
      a.map((x) => (x.id === id ? { ...x, bulan, tahun, periode: bulan && tahun ? `${tahun}${String(bulan).padStart(2, '0')}` : null } : x))
    );
  };

  const siap = antrian.filter((x) => !x.error && x.periode);
  const dobel = siap.map((x) => x.periode).filter((p, i, arr) => arr.indexOf(p) !== i);

  const simpan = async () => {
    if (!siap.length) return;
    setProses(true);
    try {
      await tambahPeriode(
        siap.map((x) => ({ periode: x.periode, fileName: x.fileName, sheetName: x.sheetName, uploadedAt: new Date().toISOString(), rows: x.rows }))
      );
      toast(`${siap.length} bulan data tersimpan`);
      setAntrian([]);
    } catch (e) {
      toast(`Gagal menyimpan: ${e.message}`, 'error');
    }
    setProses(false);
  };

  const unduhCadangan = () => {
    const blob = new Blob([JSON.stringify({ versi: 1, dibuat: new Date().toISOString(), periode: periodeData })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cadangan-tunggakan-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pulihkan = async (file) => {
    try {
      const json = JSON.parse(await file.text());
      if (!Array.isArray(json.periode)) throw new Error('format tidak dikenal');
      await tambahPeriode(json.periode.filter((p) => p.periode && Array.isArray(p.rows)));
      toast(`${json.periode.length} bulan dipulihkan dari cadangan`);
    } catch (e) {
      toast(`Cadangan tidak valid: ${e.message}`, 'error');
    }
  };

  const urut = [...periodeData].sort((a, b) => b.periode.localeCompare(a.periode));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Sumber data"
        title="Kelola Data Excel"
        desc="Unggah file DETAIL DATA TUNGGAKAN per bulan. Bisa pilih banyak file sekaligus, termasuk dari tahun berbeda (2025, 2026, dst.) untuk perbandingan tahunan."
      />

      {galat && <Callout tone="warning">{galat}</Callout>}

      <Card
        title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Sheet size={17} /> Sumber data Google Sheets</span>}
        subtitle="Tempel link spreadsheet gabungan (satu tab per bulan, nama tab seperti Detail_Data_Tunggakan_202601). Bisa beberapa link, mis. satu sheet per tahun untuk perbandingan. Sheet harus dibagikan &quot;Siapa saja yang memiliki link&quot; (Viewer)."
      >
        <div style={{ display: 'grid', gap: 8 }}>
          {daftarLink.map((x, i) => {
            const salah = x.url && !ambilIdSheet(x.url);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'end', gap: 8, flexWrap: 'wrap' }}>
                <label className="field" style={{ width: 150 }}>
                  {i === 0 && <span>Nama (mis. 2025)</span>}
                  <input className="input" value={x.nama} onChange={(e) => ubahLink(i, { nama: e.target.value })} placeholder={`Sheet ${i + 1}`} />
                </label>
                <label className="field" style={{ flex: 1, minWidth: 240 }}>
                  {i === 0 && <span>Link Google Sheet</span>}
                  <input
                    className="input"
                    value={x.url}
                    onChange={(e) => ubahLink(i, { url: e.target.value.trim() })}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    style={salah ? { borderColor: 'var(--danger)' } : undefined}
                  />
                </label>
                {x.url && !salah && (
                  <a className="btn btn-ghost btn-icon" href={x.url} target="_blank" rel="noreferrer" title="Buka Google Sheet">
                    <ExternalLink size={16} />
                  </a>
                )}
                <button className="btn btn-ghost btn-icon" onClick={() => buangLink(i)} title="Hapus link ini" aria-label="Hapus link ini">
                  <X size={16} />
                </button>
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn btn-ghost btn-sm" onClick={tambahLink}>
            <Plus size={15} /> Tambah link (tahun lain)
          </button>
          <span style={{ flex: 1 }} />
          <button className="btn btn-primary" onClick={sinkronSekarang} disabled={!linkIsi.length || sinkron.jalan || proses} title="Ambil semua tab dari semua link lalu langsung simpan">
            <RefreshCw size={16} className={sinkron.jalan ? 'spin' : ''} /> {sinkron.jalan ? sinkron.pesan || 'Menyinkronkan…' : 'Sinkronkan semua'}
          </button>
          <button className="btn btn-ghost" onClick={muatGsheet} disabled={!linkIsi.length || sinkron.jalan || proses} title="Tampilkan dulu di tabel periksa sebelum disimpan">
            <CloudDownload size={16} /> Periksa dulu
          </button>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 14, cursor: 'pointer' }}>
          <input type="checkbox" checked={gsheetAuto} onChange={(e) => ubahAuto(e.target.checked)} />
          Sinkronkan otomatis setiap kali dashboard dibuka
        </label>
        {sinkron.galat && (
          <div style={{ marginTop: 12 }}>
            <Callout tone="warning">Ada link yang gagal disinkronkan: {sinkron.galat}</Callout>
          </div>
        )}
        {sinkron.terakhir && (
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>
            Terakhir disinkronkan {new Date(sinkron.terakhir.waktu).toLocaleString('id-ID')} · {sinkron.terakhir.jumlah} bulan
            {sinkron.terakhir.periode?.length > 0 && ` (${labelPeriode(sinkron.terakhir.periode[0])} – ${labelPeriode(sinkron.terakhir.periode[sinkron.terakhir.periode.length - 1])})`}
            {sinkron.terakhir.perLink?.length > 1 &&
              ` · ${sinkron.terakhir.perLink.map((l) => `${l.nama}: ${l.jumlah} bulan${l.dari ? ` (${labelPeriode(l.dari)} – ${labelPeriode(l.sampai)})` : ''}`).join(' · ')}`}
            {sinkron.terakhir.dilewati?.length > 0 && ` · tab tanpa bulan dilewati: ${sinkron.terakhir.dilewati.join(', ')}`}
          </p>
        )}
      </Card>

      <Card title="Unggah file" subtitle="Format sama dengan file dari aplikasi (judul kolom: UNITAP, IDPEL, NAMA, ALAMAT, RBM, GARDU, TARIF, DAYA, LEMBAR, RPTAG, RPBK, …)">
        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            bacaFile([...e.dataTransfer.files]);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        >
          <div className="empty-icon" style={{ width: 56, height: 56, borderRadius: 18, display: 'grid', placeItems: 'center', background: 'var(--info-bg)', color: 'var(--info)' }}>
            <UploadCloud size={28} />
          </div>
          <b>{proses ? 'Membaca file…' : 'Tarik file Excel ke sini, atau klik untuk memilih'}</b>
          <span className="muted" style={{ fontSize: 13 }}>
            .xlsx / .xls · boleh banyak file sekaligus · data tidak dikirim ke internet
          </span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".xlsx,.xls,.xlsm,.csv"
            hidden
            onChange={(e) => {
              bacaFile([...e.target.files]);
              e.target.value = '';
            }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>Tahun bila tidak terbaca dari file</span>
            <input className="input" type="number" value={tahunDefault} onChange={(e) => setTahunDefault(+e.target.value)} style={{ width: 100 }} />
          </label>
        </div>
      </Card>

      <Card
        title={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><MapPin size={17} /> Data lokasi pelanggan (opsional)</span>}
        subtitle="Untuk peta & peringkat kecamatan di Prioritas Kunjungan. File berisi IDPEL + koordinat (LATITUDE/LONGITUDE atau KOORDINAT_X/Y) dan/atau KELURAHAN, KECAMATAN."
        actions={
          <>
            <button className="btn btn-ghost btn-sm" onClick={unduhTemplateLokasi}>
              <Download size={15} /> Template
            </button>
            {jumlahLokasi > 0 && (
              <button
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  if (window.confirm('Hapus semua data lokasi?')) {
                    await hapusLokasi();
                    toast('Data lokasi dihapus');
                  }
                }}
              >
                <Trash2 size={15} /> Hapus lokasi
              </button>
            )}
          </>
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => lokasiRef.current?.click()}>
            <Upload size={16} /> Unggah file lokasi
          </button>
          <input
            ref={lokasiRef}
            type="file"
            multiple
            accept=".xlsx,.xls,.csv"
            hidden
            onChange={(e) => {
              unggahLokasi([...e.target.files]);
              e.target.value = '';
            }}
          />
          <span className="muted" style={{ fontSize: 14 }}>
            {jumlahLokasi ? `${formatAngka(jumlahLokasi)} IDPEL sudah punya data lokasi.` : 'Belum ada data lokasi. Peringkat memakai daerah tebakan dari alamat.'}
          </span>
        </div>
      </Card>

      {antrian.length > 0 && (
        <Card
          title="Periksa sebelum disimpan"
          subtitle="Pastikan bulan & tahun tiap file benar. Periode yang sudah ada akan ditimpa."
          actions={
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => setAntrian([])}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={simpan} disabled={!siap.length || proses || dobel.length > 0}>
                <Save size={16} /> Simpan {siap.length} bulan
              </button>
            </>
          }
          flush
        >
          {dobel.length > 0 && (
            <div style={{ padding: '0 22px 12px' }}>
              <Callout tone="warning">Ada dua file dengan periode sama ({[...new Set(dobel)].map(labelPeriode).join(', ')}). Ubah salah satunya.</Callout>
            </div>
          )}
          <div className="table-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th className="nosort">File / sheet</th>
                  <th className="nosort">Periode</th>
                  <th className="nosort right">Pelanggan</th>
                  <th className="nosort right">Rp tunggakan</th>
                  <th className="nosort">Keterangan</th>
                  <th className="nosort" />
                </tr>
              </thead>
              <tbody>
                {antrian.map((x, i) => (
                  <tr key={x.id || x.fileName + i}>
                    <td>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <FileSpreadsheet size={16} className="muted" />
                        <div>
                          {x.fileName}
                          {x.sheetName && <span className="sub mono">{x.sheetName}</span>}
                        </div>
                      </div>
                    </td>
                    <td>
                      {!x.error && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <select className="select mini" value={x.bulan || ''} onChange={(e) => ubahPeriode(x.id, +e.target.value, x.tahun || tahunDefault)} aria-label="Bulan">
                            <option value="">Bulan…</option>
                            {NAMA_BULAN.map((b, j) => (
                              <option key={b} value={j + 1}>
                                {b}
                              </option>
                            ))}
                          </select>
                          <input
                            className="input"
                            type="number"
                            value={x.tahun || ''}
                            placeholder="Tahun"
                            onChange={(e) => ubahPeriode(x.id, x.bulan, +e.target.value)}
                            style={{ width: 84, padding: '5px 8px' }}
                            aria-label="Tahun"
                          />
                        </div>
                      )}
                    </td>
                    <td className="right num">{x.rows ? formatAngka(x.rows.length) : '-'}</td>
                    <td className="right num">{x.rows ? formatRupiah(x.rows.reduce((a, r) => a + r.rptag, 0)) : '-'}</td>
                    <td>
                      {x.error ? (
                        <Badge tone="danger">
                          <AlertTriangle size={12} /> {x.error}
                        </Badge>
                      ) : !x.periode ? (
                        <Badge tone="warning">Pilih bulan & tahun</Badge>
                      ) : sudahAda.has(x.periode) ? (
                        <Badge tone="warning">Menimpa {labelPeriode(x.periode)}</Badge>
                      ) : (
                        <Badge tone="good">Baru · {labelPeriode(x.periode)}</Badge>
                      )}
                    </td>
                    <td>
                      <button className="btn btn-ghost btn-icon" onClick={() => setAntrian((a) => a.filter((_, j) => j !== i))} aria-label="Buang dari antrian">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card
        title="Data tersimpan"
        subtitle={`${periodeData.length} bulan · disimpan di browser ini (IndexedDB)`}
        actions={
          <>
            <button className="btn btn-ghost btn-sm" onClick={unduhCadangan} disabled={!periodeData.length} title="Simpan semua data ke 1 file untuk dipindah ke komputer lain">
              <Download size={15} /> Cadangan
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => backupRef.current?.click()} title="Pulihkan dari file cadangan">
              <Upload size={15} /> Pulihkan
            </button>
            <input ref={backupRef} type="file" accept=".json" hidden onChange={(e) => e.target.files[0] && pulihkan(e.target.files[0])} />
            {periodeData.length > 0 && (
              <button
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  if (window.confirm('Hapus SEMUA data tunggakan dari browser ini?')) {
                    await kosongkanData();
                    toast('Semua data dihapus');
                  }
                }}
              >
                <Trash2 size={15} /> Hapus semua
              </button>
            )}
          </>
        }
        flush
      >
        {urut.length ? (
          <div className="table-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th className="nosort">Periode</th>
                  <th className="nosort">File</th>
                  <th className="nosort right">Pelanggan</th>
                  <th className="nosort right">Rp tunggakan</th>
                  <th className="nosort">Diunggah</th>
                  <th className="nosort" />
                </tr>
              </thead>
              <tbody>
                {urut.map((p) => (
                  <tr key={p.periode}>
                    <td>
                      <b>{labelPeriode(p.periode)}</b>
                    </td>
                    <td className="muted">
                      {p.fileName}
                      {cekData.get(p.periode)?.pesan.length > 0 && (
                        <div style={{ marginTop: 4 }} title={cekData.get(p.periode).pesan.join('\n')}>
                          <Badge tone="warning">
                            <AlertTriangle size={12} /> Perlu dicek: {cekData.get(p.periode).kali >= 3 ? `±${formatAngka(Math.round(cekData.get(p.periode).kali))}× jumlah pelanggan bulan lain` : cekData.get(p.periode).dobel > 0 ? `${formatAngka(cekData.get(p.periode).dobel)} IDPEL dobel` : 'jumlah pelanggan jauh lebih sedikit'}
                          </Badge>
                        </div>
                      )}
                    </td>
                    <td className="right num">{formatAngka(p.rows.length)}</td>
                    <td className="right num">{formatRupiah(p.rows.reduce((a, r) => a + r.rptag, 0))}</td>
                    <td className="muted">{p.uploadedAt ? new Date(p.uploadedAt).toLocaleString('id-ID') : '-'}</td>
                    <td>
                      <button
                        className="btn btn-ghost btn-icon"
                        aria-label={`Hapus ${labelPeriode(p.periode)}`}
                        onClick={async () => {
                          if (window.confirm(`Hapus data ${labelPeriode(p.periode)}?`)) {
                            await hapusSatuPeriode(p.periode);
                            toast(`${labelPeriode(p.periode)} dihapus`);
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted" style={{ padding: '0 22px 22px', margin: 0 }}>
            Belum ada data. Unggah file di atas.
          </p>
        )}
      </Card>

      {periodeData.length > 0 && (
        <div style={{ textAlign: 'center' }}>
          <button className="btn btn-primary" onClick={() => navigate('dashboard')}>
            Lihat Dashboard
          </button>
        </div>
      )}
    </div>
  );
}
