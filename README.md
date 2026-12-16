# Dashboard Monitoring Tunggakan AMR & Non AMR — PLN UP3 Jatinegara

Aplikasi web (React + Vite, file `.jsx`) untuk membaca file Excel **DETAIL DATA TUNGGAKAN** per bulan,
lalu menentukan **Target Operasi (TO)**, **Yarling**, **pelanggan Rupiah besar**, dan **perbandingan antar tahun**.

Semua data diproses di browser dan disimpan di browser itu sendiri (IndexedDB). Tidak ada data yang dikirim ke server.

---

## 1. Cara pakai paling cepat (tanpa instal apa pun)

Buka file **`dashboard-tunggakan-offline.html`** dengan Chrome / Edge (klik dua kali).
Lalu buka menu **Kelola Data** → tarik semua file Excel → **Simpan**.

## 2. Cara menjalankan dari kode (untuk dikembangkan)

Butuh **Node.js 18+** (https://nodejs.org).

```bash
cd dashboard-tunggakan-pln
npm install          # sekali saja
npm run dev          # buka http://localhost:5173
```

Membuat versi jadi:

```bash
npm run build          # hasil di folder dist/  (taruh di server / intranet)
npm run build:offline  # hasil di dist-offline/index.html (1 file, bisa dibuka langsung)
```

## 3. Format Excel yang dibaca

Sama dengan file `DETAIL_DATA_TUNGGAKAN_<Bulan>.xlsx`:

- Judul kolom dicari otomatis (biasanya baris ke-7): `UNITAP, UNITUP, IDPEL, NAMA, ALAMAT, RBM, KDPEMDA, GARDU, TARIF, DAYA, KOGOL, SATKER_LEGALISASI, SATKER_MIV, SUBKOGOL, LEMBAR, RPPTL, RPBPJU, RPPPN, RPMAT, TAGSUS, UJL, BP, ..., RPTAG, RPBK`
- **Periode** dibaca dari nama sheet, mis. `Detail_Data_Tunggakan_202508` = Agustus 2025.
  Kalau tidak ada, dari nama file (`... Agustus 2025.xlsx`), dan bisa dikoreksi sebelum disimpan.
- Untuk perbandingan tahun, cukup unggah file 2025 dan 2026 sekaligus.
- Bisa juga mengambil langsung dari **Google Sheets** gabungan (satu tab per bulan, nama tab `Detail_Data_Tunggakan_YYYYMM`):
  Kelola Data → *Sumber data Google Sheets* → tempel link → **Sinkronkan sekarang**. Centang *Sinkronkan otomatis* supaya
  data diperbarui setiap dashboard dibuka. Sheet harus dibagikan "Siapa saja yang memiliki link" (Viewer).
  Di Vercel, file diambil lewat fungsi `api/gsheet.js` (supaya tidak diblokir browser).

### File lokasi pelanggan (opsional, untuk peta & peringkat kecamatan)

File tunggakan tidak berisi koordinat atau kecamatan, jadi peta di **Prioritas Kunjungan** butuh file tambahan
(Kelola Data → *Data lokasi pelanggan* → **Template** untuk contoh). Kolom yang dikenali:

| Kolom | Contoh | Wajib |
|---|---|---|
| `IDPEL` | 544100123456 | ya |
| `KOORDINAT_X` / `LATITUDE` | -6.2250 | untuk peta |
| `KOORDINAT_Y` / `LONGITUDE` | 106.8700 | untuk peta |
| `KOORDINAT` (gabungan "lat, lng") | -6.2250, 106.8700 | alternatif |
| `KELURAHAN`, `KECAMATAN` | BALI MESTER, JATINEGARA | untuk peringkat |
| `KDDK` | | tidak |

Lintang/bujur yang tertukar diperbaiki otomatis. Pelanggan tanpa lokasi tetap muncul di daftar, hanya tidak di peta.

## 4. Fitur (menu)

| Menu | Gunanya |
|---|---|
| **Dashboard** | Ringkasan bulan aktif, tren 12 bulan AMR vs Non AMR, **tren 12 bulan per KOGOL dengan pilihan KOGOL** (mis. hanya 1 & 2), rekomendasi tindakan, per tarif, sebaran lembar, poin penting otomatis, teks laporan WhatsApp |
| **Saldo Tunggakan** | Saldo awal, bertambah, berkurang, dan **saldo akhir per bulan dan per tahun**; bisa dipilih Semua / AMR / Non AMR / Umum / Instansi, RPTAG atau RPTAG + BK |
| **Laporan Harian** | Rekap hasil kunjungan per tanggal (sudah bayar, janji bayar, tidak ditemui), teks laporan WhatsApp per petugas, *update cepat* tempel banyak IDPEL sudah bayar |
| **Prioritas Kunjungan** | Siapa yang didatangi dulu: prioritas Tinggi / Sedang / Rendah, peringkat kecamatan, **peta titik & peta panas** (layar penuh, lokasi saya, satelit), urutan rute terdekat, **Unduh Daftar Kunjungan** (Excel + link Google Maps) |
| **Target Operasi (TO)** | Daftar pelanggan yang ditindak (shunt trip AMR / putus sementara / bongkar rampung) dengan skor prioritas 0–100, status tindak lanjut, filter RBM, Excel & cetak |
| **Yarling** | Bayar keliling **per daerah**: peringkat kecamatan / kelurahan / RBM / gardu yang paling banyak & sering menunggak, tren per bulan, rekomendasi daerah sasaran bulan depan, unduh rencana yarling (Excel) + daftar pelanggan daerah sasaran |
| **Rupiah Besar** | Pelanggan dengan tunggakan ≥ batas (default Rp 10 jt), kurva Pareto 80%, per tarif |
| **Penunggak Kronis** | Pelanggan yang muncul berkali-kali dalam setahun, dengan pola bulan. **Filter jumlah bulan menunggak** (minimal N bulan atau tepat N bulan) dan lembar maksimal |
| **Instansi / Satker** | Tunggakan TNI/POLRI/instansi/pemda per satker, ekspor Excel 1 sheet per satker untuk surat tagihan |
| **Sosialisasi** | Daftar pelanggan untuk diingatkan (baru menunggak, 1 lembar, kronis) + template pesan yang bisa diubah, tombol Salin & WhatsApp per pelanggan |
| **Mutasi Bulanan** | Pelanggan baru menunggak, keluar dari daftar (bayar), dan lembar bertambah |
| **Wilayah & Gardu** | Rekap per kecamatan, RBM, gardu, daerah (dari alamat), tarif, kategori daya |
| **Perbandingan Tahun** | Bulan yang sama antar tahun (2025 vs 2026, dst.) + % perubahan, per tarif |
| **Unduh Laporan Tahunan** | **Semua data per tahun dalam 1 file Excel** berformat *Laporan Tunggakan AMR vs Non-AMR*: Ringkasan (per bulan, rumus), Grafik (4 grafik asli Excel), Rincian (lembar, tarif, daya, wilayah, KOGOL, RBM, frekuensi), Pelanggan Terbesar, Daftar Pelanggan, Rekap Saldo, Data, Keterangan. Ikut filter aktif (bisa dimatikan) |
| **Kelola Data** | Unggah banyak Excel sekaligus, ambil dari Google Sheet, unggah file lokasi, hapus per bulan, cadangan/pulihkan (pindah komputer) |
| **Pengaturan** | Semua batas kriteria di bawah ini |
| **Panduan** | Langkah kerja harian, arti istilah (TO, yarling, KOGOL, saldo…), pintasan keyboard, tur singkat |

Fitur tambahan di semua halaman:
- **Filter data** (kotak di atas setiap halaman): pilah per AMR / Non AMR, KOGOL, tarif, kategori daya, kecamatan, kelurahan,
  RBM, gardu, rentang Rupiah, dan jumlah lembar. Berlaku di semua menu sekaligus (grafik, tabel, Excel, cetak, PNG) sampai di-reset,
  dan tetap tersimpan saat pindah menu atau buka ulang. Filter yang dipakai ikut tertulis di PNG, cetakan, dan sheet *Keterangan* di Excel.
- **Cari pelanggan** (tekan `/` atau `Ctrl+K`) → panel detail: prioritas & skor, alamat lengkap (Maps / Salin), kelurahan-kecamatan-koordinat,
  **form Hasil kunjungan** (Sudah bayar, Janji bayar, Tidak ditemui, Menolak bayar, Alamat tidak ditemukan, Rumah kosong/bongkar, Lainnya + tanggal, petugas, catatan),
  riwayat per bulan, rincian tagihan, pesan pengingat WhatsApp.
- **Tur singkat** muncul saat pertama kali dibuka; bisa diputar lagi lewat tombol **Bantuan** di kanan atas.
- Tombol **(i)** di kartu angka menjelaskan arti angka; kartu angka dan batang grafik bisa diklik untuk menyaring.
- **Tombol PNG** di setiap grafik → gambar resolusi tinggi lengkap dengan judul, label persentase, dan legenda, siap ditempel ke PowerPoint.
- **Tombol Tabel** di grafik → lihat angka & persentase dalam tabel.
- **Excel / Cetak** di setiap tabel (cetak bisa disimpan sebagai PDF).
- Tema terang / gelap, tampilan HP.

## 5. Kriteria awal (bisa diubah di menu Pengaturan)

- **AMR** = kode RBM mengandung `AMR` (rute `HAAMRT`) **atau** daya ≥ 41.500 VA **atau** IDPEL ada di daftar AMR yang ditempel.
- **Rekomendasi tindakan** per pelanggan (urutan dicek dari atas):
  1. KOGOL 1–3 (instansi) → *Tagih via satker* (kecuali opsi "sertakan instansi" dinyalakan)
  2. AMR, ≥ 1 lembar → *Shunt trip AMR*
  3. ≥ 3 lembar → *Bongkar rampung*
  4. ≥ 2 lembar → *Putus sementara*
  5. ≤ 1 lembar dan ≤ Rp 5 juta → *Yarling (ikut daerah)*
  6. sisanya → *Surat / telepon*
- **Skor prioritas** = 45% peringkat Rupiah + 35% jumlah lembar (maks 6) + 20% bulan berturut-turut (maks 6).
  **Tinggi** ≥ 50, **Sedang** 25–49, **Rendah** < 25 (bisa diubah).
- **Status TO**: belum, surat, putus sementara, shunt trip, **modem off**, bongkar rampung, janji bayar, lunas.
- **Saldo akhir** bulan = total tunggakan di file bulan itu. Saldo awal = saldo akhir bulan sebelumnya.
  Saldo akhir tahun = posisi bulan terakhir yang ada di tahun itu.
- **Rupiah besar** ≥ Rp 10.000.000. **Penunggak kronis** ≥ 6 bulan per tahun.

## 6. Struktur kode

```
src/
  main.jsx                     titik awal aplikasi
  App.jsx                      kerangka halaman + navigasi
  config/settings.js           ANGKA BATAS AWAL, label tarif/KOGOL, daerah, warna grafik
  features/index.js            DAFTAR MENU (tambah/hapus fitur di sini)
  features/
    dashboard/                 DashboardPage + grafik-grafiknya (1 file per grafik, mis. TrenKogolChart.jsx)
    saldo/                     SaldoPage.jsx (saldo per bulan & tahun)
    laporan-harian/            LaporanHarianPage.jsx
    prioritas-kunjungan/       PrioritasKunjunganPage, PetaPelanggan (Leaflet), PeringkatKecamatan
    sosialisasi/               SosialisasiPage.jsx
    panduan/                   PanduanPage.jsx + langkah.js (isi panduan & istilah)
    target-operasi/            TargetOperasiPage.jsx
    yarling/                   YarlingPage.jsx
    rupiah-besar/              RupiahBesarPage.jsx
    penunggak-kronis/          PenunggakKronisPage.jsx
    instansi/                  InstansiPage.jsx
    mutasi/                    MutasiPage.jsx
    wilayah/                   WilayahPage.jsx
    perbandingan/              PerbandinganTahunPage.jsx
    laporan-tahunan/           LaporanTahunanPage.jsx (unduh Excel per tahun)
    pelanggan/                 PelangganDrawer.jsx (panel detail) + FormKunjungan.jsx
    kelola-data/               KelolaDataPage.jsx (unggah Excel)
    pengaturan/                PengaturanPage.jsx
  components/
    layout/                    Sidebar, Topbar, Hero (tampilan PLN), TurSingkat, FilterBar
    ui/                        Card, KpiCard, DataTable, ChartCard, Badge, dll (dipakai ulang)
  context/DataContext.jsx      sumber data bersama untuk semua halaman
  utils/
    filter.js                  FILTER GLOBAL (pilihan & aturan penyaringan)
    excelParser.js             pembaca Excel + ekspor Excel
    xlsxWriter.js              penulis .xlsx dengan gaya, rumus & grafik (pakai fflate)
    laporanTahunan.js          isi file Laporan Tahunan (sheet, tabel, grafik)
    analytics.js               LOGIKA TO, yarling, mutasi, pareto, skor
    exporter.js                cetak, salin WhatsApp, unduh grafik PNG
    storage.js                 penyimpanan di browser
    format.js                  format Rupiah, angka, tanggal
    lokasi.js                  link Google Maps & alamat lengkap
  styles/global.css            warna tema PLN (ubah variabel di :root)
```

Menambah fitur baru: buat folder di `src/features/nama-fitur/`, buat `NamaFiturPage.jsx`,
lalu daftarkan di `src/features/index.js`. Data tersedia lewat `const { aktif, rowsByPeriode, settings } = useData();`.

## 7. Catatan

- Data tersimpan per browser. Untuk pindah komputer, pakai **Kelola Data → Cadangan**, lalu **Pulihkan** di komputer lain.
- Status tindak lanjut TO dan hasil kunjungan juga tersimpan di browser yang sama (ikut di file Cadangan).
- Peta memakai OpenStreetMap / Esri, jadi butuh internet untuk gambar petanya. Bagian lain jalan tanpa internet.
- Pustaka `xlsx` versi npm 0.18.5 dipakai seperti aplikasi lama. Versi terbaru SheetJS tersedia di https://cdn.sheetjs.com bila ingin diperbarui.


## Tanpa KCIC & cek data
- Tombol **Tanpa KCIC** di bar filter membuang 5 IDPEL KCIC (daftar di `src/config/settings.js` → `KCIC_IDPEL`) dari semua hitungan, grafik, tabel, dan Excel.
- Bulan yang jumlah pelanggannya tidak wajar (≥ 3× bulan lain) atau punya IDPEL dobel diberi peringatan di Dashboard dan Kelola Data (`src/utils/cekData.js`).
