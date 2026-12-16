import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS, KCIC_SET } from '../config/settings.js';
import {
  ambilSemuaPeriode, simpanPeriode, hapusPeriode, hapusSemua, bacaLokal, tulisLokal,
  ambilSemuaLokasi, simpanLokasi, hapusSemuaLokasi
} from '../utils/storage.js';
import { enrichRows, bangunRiwayat, analisisPeriode } from '../utils/analytics.js';
import { FILTER_KOSONG, buatPencocok, jumlahFilter, potonganFilter } from '../utils/filter.js';
import { bangunIndeksGardu } from '../utils/geoAlamat.js';
import { cekKewajaranData } from '../utils/cekData.js';
import { bacaGoogleSheet, bacaDaftarLink, KEY_GSHEET_AUTO, KEY_GSHEET_TERAKHIR } from '../utils/googleSheet.js';

// =====================================================================
//  DataContext: satu sumber data untuk semua halaman.
//  - periodeData   : data mentah per bulan (dari IndexedDB)
//  - rowsByPeriode : Map periode -> baris yang sudah diperkaya (AMR, daerah, total)
//  - periodeAktif  : bulan yang sedang dilihat (dipilih di bagian atas)
//  - aktif         : baris periode aktif + rekomendasi tindakan & skor
//  - status        : catatan tindak lanjut lapangan (TO / yarling)
//  - filter        : FILTER GLOBAL (AMR, KOGOL, tarif, daya, wilayah, RBM,
//                    gardu, Rupiah, lembar). rowsByPeriode, aktif & riwayat
//                    yang dibagikan ke halaman SUDAH tersaring. Versi lengkap
//                    tersedia sebagai rowsByPeriodeSemua / riwayatSemua.
// =====================================================================

const DataContext = createContext(null);
let sudahSinkronOtomatis = false; // cegah sinkron dobel (React StrictMode)

const KEY_SETTINGS = 'pln_tunggakan_settings';
const KEY_STATUS = 'pln_tunggakan_status';
const KEY_PERIODE = 'pln_tunggakan_periode_aktif';
const KEY_FILTER = 'pln_tunggakan_filter';
const KEY_KCIC = 'pln_tunggakan_tanpa_kcic';

export function DataProvider({ children }) {
  const [periodeData, setPeriodeData] = useState([]);
  const [lokasiList, setLokasiList] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [settings, setSettingsState] = useState(() => ({ ...DEFAULT_SETTINGS, ...bacaLokal(KEY_SETTINGS, {}) }));
  const [status, setStatusState] = useState(() => bacaLokal(KEY_STATUS, {}));
  const [periodeAktif, setPeriodeAktifState] = useState(() => bacaLokal(KEY_PERIODE, ''));
  const [pelangganDibuka, setPelangganDibuka] = useState(null);
  // TANPA KCIC: bila true, 5 IDPEL KCIC (config/settings.js) dibuang dari SEMUA hitungan
  const [tanpaKcic, setTanpaKcicState] = useState(() => !!bacaLokal(KEY_KCIC, false));
  const [filter, setFilterState] = useState(() => ({ ...FILTER_KOSONG, ...bacaLokal(KEY_FILTER, {}) }));

  // ---------- muat dari IndexedDB ----------
  const muatUlang = useCallback(async () => {
    try {
      const [semua, lok] = await Promise.all([ambilSemuaPeriode(), ambilSemuaLokasi().catch(() => [])]);
      setPeriodeData(semua || []);
      setLokasiList(lok || []);
      setGalat('');
    } catch (e) {
      setGalat(`Gagal membaca penyimpanan browser: ${e.message}`);
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  // ---------- sumber Google Sheets ----------
  // sinkron = { jalan, pesan, galat, terakhir:{waktu, jumlah, periode[]} }
  const [sinkron, setSinkron] = useState(() => ({ jalan: false, pesan: '', galat: '', terakhir: bacaLokal(KEY_GSHEET_TERAKHIR, null) }));

  /**
   * Ambil semua tab dari SEMUA Google Sheet di daftar (mis. sheet 2025 + sheet 2026)
   * lalu LANGSUNG simpan. Bulan yang sama ditimpa. Bila satu link gagal, link lain tetap diproses.
   * @param {{nama?:string, url:string}[]} daftar
   */
  const sinkronGoogleSheet = useCallback(
    async (daftar) => {
      const links = (Array.isArray(daftar) ? daftar : [{ url: daftar }]).filter((x) => x && String(x.url || '').trim());
      if (!links.length) throw new Error('Belum ada link Google Sheet');
      setSinkron((s) => ({ ...s, jalan: true, galat: '', pesan: 'Mengambil data dari Google Sheet…' }));
      try {
        const perPeriode = new Map();
        const perLink = [];
        const gagal = [];
        const dilewati = [];
        for (let i = 0; i < links.length; i++) {
          const { nama = '', url } = links[i];
          const label = nama || `Link ${i + 1}`;
          setSinkron((s) => ({ ...s, pesan: `Mengambil ${label} (${i + 1}/${links.length})…` }));
          try {
            const sheets = await bacaGoogleSheet(url, new Date().getFullYear(), nama, i);
            const ada = sheets.filter((x) => x.periode);
            // bila periode sama muncul dua kali, yang terakhir (link paling bawah / tab paling kanan) dipakai
            ada.forEach((x) => perPeriode.set(x.periode, x));
            sheets.filter((x) => !x.periode).forEach((x) => dilewati.push(`${label}: ${x.sheetName}`));
            const urut = ada.map((x) => x.periode).sort();
            perLink.push({ nama: label, jumlah: ada.length, dari: urut[0] || '', sampai: urut[urut.length - 1] || '' });
          } catch (e) {
            gagal.push({ nama: label, pesan: e.message });
          }
        }
        if (!perPeriode.size) throw new Error(gagal.map((g) => `${g.nama}: ${g.pesan}`).join(' · ') || 'Tidak ada data');

        const waktu = new Date().toISOString();
        for (const x of perPeriode.values()) {
          await simpanPeriode({ periode: x.periode, fileName: x.fileName, sheetName: x.sheetName, sumber: 'gsheet', uploadedAt: waktu, rows: x.rows });
        }
        const terakhir = { waktu, jumlah: perPeriode.size, periode: [...perPeriode.keys()].sort(), perLink, gagal, dilewati };
        tulisLokal(KEY_GSHEET_TERAKHIR, terakhir);
        await muatUlang();
        setSinkron({ jalan: false, pesan: '', galat: gagal.length ? gagal.map((g) => `${g.nama}: ${g.pesan}`).join(' · ') : '', terakhir });
        return terakhir;
      } catch (e) {
        setSinkron((s) => ({ ...s, jalan: false, pesan: '', galat: e.message }));
        throw e;
      }
    },
    [muatUlang]
  );

  // sinkron otomatis sekali tiap kali dashboard dibuka (bila diaktifkan di Kelola Data)
  useEffect(() => {
    if (sudahSinkronOtomatis) return;
    sudahSinkronOtomatis = true;
    const daftar = bacaDaftarLink().filter((x) => x.url);
    if (daftar.length && bacaLokal(KEY_GSHEET_AUTO, false)) sinkronGoogleSheet(daftar).catch(() => {});
  }, [sinkronGoogleSheet]);

  // ---------- turunan ----------
  const settingsEfektif = useMemo(
    () => ({ ...settings, amrIdpelSet: new Set((settings.amrIdpelList || []).map(String)) }),
    [settings]
  );

  const periodeUrut = useMemo(() => periodeData.map((p) => p.periode).sort(), [periodeData]);

  const lokasi = useMemo(() => new Map(lokasiList.map((x) => [x.idpel, x])), [lokasiList]);

  // gardu -> kelurahan terbanyak, untuk menebak lokasi alamat yang tidak dikenali
  const indeksGardu = useMemo(() => bangunIndeksGardu(periodeData, lokasi), [periodeData, lokasi]);

  const rowsByPeriodeSemua = useMemo(() => {
    const m = new Map();
    [...periodeData]
      .sort((a, b) => a.periode.localeCompare(b.periode))
      .forEach((p) => {
        const rows = tanpaKcic ? p.rows.filter((r) => !KCIC_SET.has(String(r.idpel))) : p.rows;
        m.set(p.periode, enrichRows(rows, p.periode, settingsEfektif, lokasi, indeksGardu));
      });
    return m;
  }, [periodeData, settingsEfektif, lokasi, indeksGardu, tanpaKcic]);

  // peringatan data tidak wajar per bulan (jumlah pelanggan melonjak, IDPEL dobel)
  const cekData = useMemo(() => cekKewajaranData(periodeData), [periodeData]);

  // berapa baris/Rupiah KCIC di bulan aktif (untuk info di tombol)
  const infoKcic = useMemo(() => {
    const out = new Map();
    for (const p of periodeData) {
      const rows = p.rows.filter((r) => KCIC_SET.has(String(r.idpel)));
      out.set(p.periode, { jumlah: rows.length, rp: rows.reduce((a, r) => a + (+r.rptag || 0), 0) });
    }
    return out;
  }, [periodeData]);

  // riwayat & analisis (skor, beruntun) selalu dihitung dari data LENGKAP supaya skor tidak berubah-ubah
  const riwayatSemua = useMemo(() => bangunRiwayat(rowsByPeriodeSemua), [rowsByPeriodeSemua]);

  // ---------- filter global ----------
  const cocok = useMemo(() => buatPencocok(filter), [filter]);
  const rowsByPeriode = useMemo(() => {
    if (!cocok) return rowsByPeriodeSemua;
    const m = new Map();
    for (const [p, rows] of rowsByPeriodeSemua) m.set(p, rows.filter(cocok));
    return m;
  }, [rowsByPeriodeSemua, cocok]);
  const riwayat = useMemo(() => (cocok ? bangunRiwayat(rowsByPeriode) : riwayatSemua), [cocok, rowsByPeriode, riwayatSemua]);

  // pilihan yang tersedia untuk filter (dari semua bulan)
  const opsiFilter = useMemo(() => {
    const kumpul = { kogol: new Set(), tarif: new Set(), wilayah: new Set(), kelurahan: new Set(), rbm: new Set(), gardu: new Set() };
    for (const rows of rowsByPeriodeSemua.values()) {
      for (const r of rows) {
        kumpul.kogol.add(r.kogol ?? 0);
        kumpul.tarif.add(r.tarif);
        kumpul.wilayah.add(r.wilayah || 'LAINNYA');
        if (r.kelurahan) kumpul.kelurahan.add(r.kelurahan);
        kumpul.rbm.add(r.rbm);
        kumpul.gardu.add(r.gardu);
      }
    }
    const urut = (set) => [...set].sort((a, b) => String(a).localeCompare(String(b), 'id', { numeric: true }));
    return Object.fromEntries(Object.entries(kumpul).map(([k, v]) => [k, urut(v)]));
  }, [rowsByPeriodeSemua]);

  const tahunList = useMemo(() => [...new Set(periodeUrut.map((p) => +p.slice(0, 4)))].sort(), [periodeUrut]);

  const periodeEfektif = periodeUrut.includes(periodeAktif) ? periodeAktif : periodeUrut[periodeUrut.length - 1] || '';

  const aktifSemua = useMemo(() => {
    if (!periodeEfektif) return [];
    return analisisPeriode(rowsByPeriodeSemua.get(periodeEfektif) || [], periodeEfektif, riwayatSemua, periodeUrut, settingsEfektif);
  }, [periodeEfektif, rowsByPeriodeSemua, riwayatSemua, periodeUrut, settingsEfektif]);

  const aktif = useMemo(() => (cocok ? aktifSemua.filter(cocok) : aktifSemua), [aktifSemua, cocok]);

  // peta IDPEL -> baris (LENGKAP, untuk panel detail pelanggan)
  const aktifMap = useMemo(() => new Map(aktifSemua.map((r) => [r.idpel, r])), [aktifSemua]);

  const periodeSebelum = useMemo(() => {
    const i = periodeUrut.indexOf(periodeEfektif);
    return i > 0 ? periodeUrut[i - 1] : '';
  }, [periodeUrut, periodeEfektif]);

  // ---------- aksi ----------
  const setPeriodeAktif = (p) => {
    setPeriodeAktifState(p);
    tulisLokal(KEY_PERIODE, p);
  };

  const setSettings = (patch) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      tulisLokal(KEY_SETTINGS, next);
      return next;
    });
  };

  const setFilter = (patch) => {
    setFilterState((prev) => {
      const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
      tulisLokal(KEY_FILTER, next);
      return next;
    });
  };
  const setTanpaKcic = (v) => {
    setTanpaKcicState(v);
    tulisLokal(KEY_KCIC, v);
  };
  const resetFilter = () => {
    setFilterState(FILTER_KOSONG);
    tulisLokal(KEY_FILTER, FILTER_KOSONG);
  };

  const resetSettings = () => {
    setSettingsState(DEFAULT_SETTINGS);
    tulisLokal(KEY_SETTINGS, DEFAULT_SETTINGS);
  };

  /** jenis: 'to' | 'yarling' */
  const setStatus = (jenis, periode, idpel, patch) => {
    setStatusState((prev) => {
      const key = `${jenis}:${periode}:${idpel}`;
      const next = { ...prev, [key]: { ...(prev[key] || {}), ...patch, diubah: new Date().toISOString() } };
      tulisLokal(KEY_STATUS, next);
      return next;
    });
  };

  const getStatus = (jenis, periode, idpel) => status[`${jenis}:${periode}:${idpel}`] || {};

  const tambahPeriode = async (items) => {
    for (const it of items) await simpanPeriode(it);
    await muatUlang();
  };

  const hapusSatuPeriode = async (periode) => {
    await hapusPeriode(periode);
    await muatUlang();
  };

  const tambahLokasi = async (list) => {
    await simpanLokasi(list);
    await muatUlang();
  };

  const hapusLokasi = async () => {
    await hapusSemuaLokasi();
    await muatUlang();
  };

  const kosongkanData = async () => {
    await hapusSemua();
    await muatUlang();
  };

  const value = {
    memuat,
    galat,
    periodeData,
    periodeUrut,
    tahunList,
    rowsByPeriode,
    rowsByPeriodeSemua,
    riwayat,
    riwayatSemua,
    filter,
    setFilter,
    resetFilter,
    jumlahFilter: jumlahFilter(filter),
    // "Tanpa KCIC" ikut ditulis di judul ekspor/PNG/Excel supaya jelas datanya
    ringkasanFilter: [tanpaKcic ? 'Tanpa KCIC' : '', ...potonganFilter(filter).map((x) => x.teks)].filter(Boolean).join(' · '),
    ringkasanFilterSaja: potonganFilter(filter).map((x) => x.teks).join(' · '),
    tanpaKcic,
    setTanpaKcic,
    infoKcic,
    cekData,
    cocok: cocok || (() => true),
    opsiFilter,
    jumlahSemua: aktifSemua.length,
    periodeAktif: periodeEfektif,
    periodeSebelum,
    setPeriodeAktif,
    aktif,
    aktifMap,
    settings: settingsEfektif,
    setSettings,
    resetSettings,
    status,
    setStatus,
    getStatus,
    tambahPeriode,
    hapusSatuPeriode,
    kosongkanData,
    sinkron,
    sinkronGoogleSheet,
    jumlahLokasi: lokasiList.length,
    tambahLokasi,
    hapusLokasi,
    pelangganDibuka,
    bukaPelanggan: setPelangganDibuka
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData harus dipakai di dalam <DataProvider>');
  return ctx;
}
