import { UploadCloud, LayoutDashboard, MapPin, ClipboardCheck, CalendarCheck2 } from 'lucide-react';

// Langkah kerja harian — dipakai di halaman Panduan dan Tur singkat.
export const LANGKAH = [
  {
    icon: UploadCloud,
    judul: 'Unggah Excel tunggakan',
    isi: 'Buka Kelola Data, tarik file DETAIL DATA TUNGGAKAN tiap bulan (boleh sekaligus 2025 & 2026), lalu klik Simpan. Bila punya file koordinat pelanggan, unggah juga di bagian Data Lokasi supaya peta terisi.',
    ke: 'data',
    tombol: 'Buka Kelola Data'
  },
  {
    icon: LayoutDashboard,
    judul: 'Lihat ringkasan',
    isi: 'Dashboard menampilkan total tunggakan, tren per bulan, dan poin penting. Pilih bulan di kanan atas. Tombol PNG di tiap grafik untuk ditempel ke PowerPoint.',
    ke: 'dashboard',
    tombol: 'Buka Dashboard'
  },
  {
    icon: MapPin,
    judul: 'Tentukan siapa yang didatangi',
    isi: 'Prioritas Kunjungan: klik kecamatan, ubah urutan ke Rute terdekat, lalu unduh daftar untuk petugas. Target Operasi untuk pemutusan / shunt trip. Yarling untuk memilih daerah yang paling banyak & sering menunggak sebagai lokasi bayar keliling bulan depan.',
    ke: 'kunjungan',
    tombol: 'Buka Prioritas Kunjungan'
  },
  {
    icon: ClipboardCheck,
    judul: 'Catat hasil kunjungan',
    isi: 'Klik nama pelanggan (di tabel, peta, atau hasil pencarian), pilih hasil: Sudah bayar, Janji bayar, Tidak ditemui, dll, isi petugas & catatan, lalu Simpan hasil.',
    ke: 'kunjungan',
    tombol: 'Coba sekarang'
  },
  {
    icon: CalendarCheck2,
    judul: 'Kirim laporan harian',
    isi: 'Laporan Harian merangkum hasil kunjungan per tanggal dan per petugas. Klik Salin lalu tempel ke grup WhatsApp. Banyak IDPEL yang sudah bayar bisa ditandai sekaligus di sana.',
    ke: 'laporan',
    tombol: 'Buka Laporan Harian'
  }
];

export const ISTILAH = [
  ['TO (Target Operasi)', 'Pelanggan yang perlu ditindak: shunt trip (AMR), putus sementara, atau bongkar rampung.'],
  ['Yarling', 'Bayar keliling per daerah: kegiatan penagihan di daerah (kecamatan/kelurahan/RBM/gardu) yang banyak & sering menunggak, dijadwalkan bulan depan untuk menaikkan daya bayar daerah itu.'],
  ['AMR', 'Pelanggan dengan meter baca jarak jauh (rute RBM HAAMRT / daya besar). Bisa diputus jarak jauh (shunt trip).'],
  ['Lembar', 'Jumlah bulan tagihan yang belum dibayar.'],
  ['Skor prioritas', '0–100, gabungan besar Rupiah (45), jumlah lembar (35), dan berapa bulan berturut-turut menunggak (20).'],
  ['Tinggi / Sedang / Rendah', 'Kelompok skor prioritas kunjungan. Batasnya bisa diubah di Pengaturan.'],
  ['KOGOL', '0 = umum, 1 = TNI/POLRI, 2 = instansi vertikal, 3 = pemda. Instansi ditagih lewat satker.'],
  ['RBM', 'Rute baca meter. Dipakai untuk membagi wilayah petugas.'],
  ['RPBK', 'Biaya keterlambatan (denda). Total harus bayar = tunggakan + RPBK.']
];
