// =====================================================================
//  PENGATURAN UTAMA APLIKASI
//  Semua angka batas (threshold) di bawah ini bisa diubah langsung dari
//  menu "Pengaturan" di aplikasi. Nilai di file ini adalah nilai awal.
// =====================================================================

export const APP_INFO = {
  nama: 'Monitoring Tunggakan',
  unit: 'PLN UP3 Jatinegara',
  subjudul: 'AMR & Non AMR'
};

export const DEFAULT_SETTINGS = {
  // --- Klasifikasi AMR ---
  // Pelanggan dianggap AMR jika SALAH SATU terpenuhi:
  //  1. kode RBM mengandung kata kunci ini (di data Jatinegara rute AMR = HAAMRT)
  //  2. daya >= amrMinDaya (VA)
  //  3. IDPEL-nya ada di daftar AMR yang ditempel di menu Pengaturan
  amrRbmKeyword: 'AMR',
  amrMinDaya: 41500,
  amrIdpelList: [],

  // --- Target Operasi (TO) ---
  amrToMinLembar: 1, // pelanggan AMR masuk TO (shunt trip) mulai lembar ini
  toMinLembar: 2, // minimal lembar tunggakan agar masuk TO (non AMR)
  toMinRp: 0, // minimal Rupiah tunggakan agar masuk TO (0 = semua)
  toBongkarLembar: 3, // lembar >= ini direkomendasikan Bongkar Rampung
  toSertakanInstansi: false, // masukkan pelanggan instansi (KOGOL 1-3) ke TO?

  // --- Yarling (Bayar Keliling) ---
  // Yarling = kegiatan bayar keliling per DAERAH yang banyak & sering menunggak (menu Yarling)
  yarlingMaxLembar: 1, // pelanggan umum non AMR dengan lembar <= ini ditandai "Yarling (ikut daerah)"
  yarlingMaxRp: 5000000, // ... dan tagihan <= ini
  yarlingJumlahDaerah: 3, // jumlah daerah yang direkomendasikan untuk yarling bulan depan
  yarlingJendela: 6, // riwayat berapa bulan untuk menilai daerah yang SERING menunggak

  // --- Pelanggan Rupiah Besar ---
  rpBesarMin: 10000000, // tunggakan >= nilai ini dianggap Rupiah besar

  // --- Prioritas Kunjungan (skor 0-100, lihat utils/analytics.js) ---
  prioritasTinggiMin: 50, // skor >= ini = Prioritas Tinggi
  prioritasSedangMin: 25, // skor >= ini = Prioritas Sedang, di bawahnya Rendah

  // --- Penunggak Kronis ---
  kronisMinBulan: 6 // muncul di data tunggakan >= sekian bulan dalam setahun
};

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Kode golongan pelanggan (KOGOL) pada data DETAIL DATA TUNGGAKAN
export const KOGOL_LABEL = {
  0: 'Umum',
  1: 'TNI / POLRI',
  2: 'Instansi Vertikal',
  3: 'Pemerintah Daerah'
};

export const TARIF_LABEL = {
  R1: 'Rumah Tangga Kecil',
  R1M: 'Rumah Tangga Kecil (Mampu)',
  R2: 'Rumah Tangga Menengah',
  R3: 'Rumah Tangga Besar',
  B1: 'Bisnis Kecil',
  B2: 'Bisnis Menengah',
  B3: 'Bisnis Besar',
  P1: 'Kantor Pemerintah Kecil',
  P2: 'Kantor Pemerintah Besar',
  P3: 'Penerangan Jalan Umum',
  S1: 'Sosial Kecil',
  S2: 'Sosial',
  I1: 'Industri Kecil',
  I2: 'Industri Menengah',
  I3: 'Industri Besar',
  C: 'Curah',
  L: 'Layanan Khusus'
};

// Pemetaan lingkup daerah dari alamat (diambil dari aplikasi lama)
export const DAERAH_RULES = [
  { nama: 'TEBET', regex: /\b(TEBET|TBT|TEBE|GUDANG PELURU|ASEM BARIS)\b/i },
  { nama: 'CIPINANG', regex: /\b(CIPINANG|CIP|CIPC|CIPB|CIPBESEL|CIMPDK|PWI)\b/i },
  { nama: 'MENTENG DALAM / SAHARJO', regex: /\b(MENTENG|MENT|SAHARJO|CASABLANCA|SUPOMO|RASAMALA|DUKUH PATRA|PAL BATU)\b/i },
  { nama: 'JATINEGARA', regex: /\b(JATINEGARA|JTN|BEKASI TIMUR|BEKASI TMR|RW BUNGA)\b/i },
  { nama: 'BUKIT DURI', regex: /\b(BUKIT DURI|BKT DR|BK DURI|BKT|BUKI)\b/i },
  { nama: 'MATRAMAN', regex: /\b(MATRAMAN|MATR|TEGALAN|PALMERIAM|PISANGAN)\b/i },
  { nama: 'KEBON BARU', regex: /\b(KEB BARU|KB BARU|KEBON BARU)\b/i },
  { nama: 'BIDARA CINA / OTISTA', regex: /\b(BID CINA|BIDARA CINA|OTISTA|OTTO ISKANDARDINATA|PEDATI|KB NANAS)\b/i },
  { nama: 'CAWANG', regex: /\b(CAWANG|PANJAITAN)\b/i },
  { nama: 'KAMPUNG MELAYU', regex: /\b(KP MELAYU|KAMPUNG MELAYU|MELAYU|SYAFEI)\b/i },
  { nama: 'MANGGARAI', regex: /\b(MANGGARAI|MANGGARA)\b/i },
  { nama: 'HALIM', regex: /\b(HALIM|MARASING|LANUD)\b/i }
];

// Warna grafik (sudah dicek aman untuk buta warna, terang & gelap)
export const CHART_COLORS = {
  light: ['#1d5bd8', '#d9822b', '#0f9d76', '#8e59d6', '#d1466e'],
  dark: ['#4f83f5', '#c98230', '#2fa883', '#9a74e0', '#e05a80']
};

// Status tindak lanjut lapangan
export const STATUS_TO = [
  { value: '', label: 'Belum ditindak' },
  { value: 'surat', label: 'Surat peringatan' },
  { value: 'ps', label: 'Putus sementara' },
  { value: 'shunt', label: 'Shunt trip (AMR)' },
  { value: 'modem_off', label: 'Modem off (AMR)' },
  { value: 'br', label: 'Bongkar rampung' },
  { value: 'janji', label: 'Janji bayar' },
  { value: 'lunas', label: 'Sudah lunas' }
];

// Hasil kunjungan lapangan (dipakai di Prioritas Kunjungan, Yarling, dan panel pelanggan)
export const STATUS_KUNJUNGAN = [
  { value: '', label: 'Belum dikunjungi', warna: '#9aa3b2' },
  { value: 'bayar', label: 'Sudah bayar', warna: '#0e8a5f' },
  { value: 'janji', label: 'Janji bayar', warna: '#1d5bd8' },
  { value: 'tidak_ditemui', label: 'Tidak ditemui', warna: '#c98230' },
  { value: 'menolak', label: 'Menolak bayar', warna: '#c8312b' },
  { value: 'alamat_salah', label: 'Alamat tidak ditemukan', warna: '#d9822b' },
  { value: 'kosong', label: 'Rumah kosong / bongkar', warna: '#6b7385' },
  { value: 'lainnya', label: 'Lainnya', warna: '#3a4a7a' }
];

export const PRIORITAS = {
  tinggi: { label: 'Tinggi', warna: '#c8312b', tone: 'danger' },
  sedang: { label: 'Sedang', warna: '#d9822b', tone: 'warning' },
  rendah: { label: 'Rendah', warna: '#c9a227', tone: 'neutral' }
};
export const WARNA_DIKUNJUNGI = '#0e8a5f';

// =====================================================================
//  PELANGGAN KCIC (Kereta Cepat) — dikecualikan saat tombol "Tanpa KCIC"
//  di bagian atas aplikasi dinyalakan. Tambah/kurangi IDPEL di sini.
// =====================================================================
export const KCIC_IDPEL = [
  { idpel: '544104351417', nama: 'Eri Wobowo' },
  { idpel: '547104687734', nama: 'KCIC' },
  { idpel: '547104923298', nama: 'KCIC 20 KV Halim 2' },
  { idpel: '547104923302', nama: 'KCIC 20 KV Halim 1' },
  { idpel: '547104960177', nama: 'PT. KCIC' }
];
export const KCIC_SET = new Set(KCIC_IDPEL.map((x) => x.idpel));
