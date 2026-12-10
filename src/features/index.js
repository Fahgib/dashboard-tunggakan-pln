// =====================================================================
//  DAFTAR FITUR / MENU
//  Tiap fitur ada di foldernya sendiri di src/features/<nama-fitur>/.
//  Untuk menyembunyikan fitur: hapus/komentari barisnya di sini.
//  Untuk menambah fitur: buat folder baru, lalu daftarkan di sini.
// =====================================================================
import {
  LayoutDashboard, Target, Footprints, Gem, Flame, Landmark, ArrowLeftRight, MapPinned, CalendarRange, UploadCloud, Settings,
  MapPin, CalendarCheck2, Megaphone, LifeBuoy, Wallet, FileSpreadsheet
} from 'lucide-react';

import DashboardPage from './dashboard/DashboardPage.jsx';
import TargetOperasiPage from './target-operasi/TargetOperasiPage.jsx';
import YarlingPage from './yarling/YarlingPage.jsx';
import RupiahBesarPage from './rupiah-besar/RupiahBesarPage.jsx';
import PenunggakKronisPage from './penunggak-kronis/PenunggakKronisPage.jsx';
import InstansiPage from './instansi/InstansiPage.jsx';
import MutasiPage from './mutasi/MutasiPage.jsx';
import WilayahPage from './wilayah/WilayahPage.jsx';
import PerbandinganTahunPage from './perbandingan/PerbandinganTahunPage.jsx';
import KelolaDataPage from './kelola-data/KelolaDataPage.jsx';
import PengaturanPage from './pengaturan/PengaturanPage.jsx';
import PrioritasKunjunganPage from './prioritas-kunjungan/PrioritasKunjunganPage.jsx';
import LaporanHarianPage from './laporan-harian/LaporanHarianPage.jsx';
import SosialisasiPage from './sosialisasi/SosialisasiPage.jsx';
import PanduanPage from './panduan/PanduanPage.jsx';
import SaldoPage from './saldo/SaldoPage.jsx';
import LaporanTahunanPage from './laporan-tahunan/LaporanTahunanPage.jsx';

export const MENU = [
  {
    grup: 'Ringkasan',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, page: DashboardPage, info: 'Ringkasan bulan ini & grafik' },
      { id: 'saldo', label: 'Saldo Tunggakan', icon: Wallet, page: SaldoPage, info: 'Saldo akhir per bulan & per tahun' },
      { id: 'laporan', label: 'Laporan Harian', icon: CalendarCheck2, page: LaporanHarianPage, info: 'Hasil kunjungan per tanggal + laporan WA' }
    ]
  },
  {
    grup: 'Tindakan Lapangan',
    items: [
      { id: 'kunjungan', label: 'Prioritas Kunjungan', icon: MapPin, page: PrioritasKunjunganPage, info: 'Siapa didatangi dulu + peta' },
      { id: 'to', label: 'Target Operasi (TO)', icon: Target, page: TargetOperasiPage, info: 'Shunt trip / putus / bongkar' },
      { id: 'yarling', label: 'Yarling', icon: Footprints, page: YarlingPage, info: 'Daerah sasaran bayar keliling bulan depan' },
      { id: 'rupiah-besar', label: 'Rupiah Besar', icon: Gem, page: RupiahBesarPage, info: 'Tunggakan terbesar' },
      { id: 'kronis', label: 'Penunggak Kronis', icon: Flame, page: PenunggakKronisPage, info: 'Sering menunggak' },
      { id: 'instansi', label: 'Instansi / Satker', icon: Landmark, page: InstansiPage, info: 'TNI/POLRI/pemerintah per satker' },
      { id: 'sosialisasi', label: 'Sosialisasi', icon: Megaphone, page: SosialisasiPage, info: 'Pesan WA edukasi bayar' }
    ]
  },
  {
    grup: 'Analisis',
    items: [
      { id: 'mutasi', label: 'Mutasi Bulanan', icon: ArrowLeftRight, page: MutasiPage },
      { id: 'wilayah', label: 'Wilayah & Gardu', icon: MapPinned, page: WilayahPage },
      { id: 'perbandingan', label: 'Perbandingan Tahun', icon: CalendarRange, page: PerbandinganTahunPage }
    ]
  },
  {
    grup: 'Data',
    items: [
      { id: 'data', label: 'Kelola Data', icon: UploadCloud, page: KelolaDataPage },
      { id: 'laporan-tahunan', label: 'Unduh Laporan Tahunan', icon: FileSpreadsheet, page: LaporanTahunanPage, info: 'Semua data per tahun dalam 1 file Excel' },
      { id: 'pengaturan', label: 'Pengaturan', icon: Settings, page: PengaturanPage },
      { id: 'panduan', label: 'Panduan', icon: LifeBuoy, page: PanduanPage, info: 'Cara memakai aplikasi' }
    ]
  }
];

export const SEMUA_FITUR = MENU.flatMap((g) => g.items);
