import { useMemo } from 'react';
import { Banknote, Users, Cpu, Plug, Receipt, Landmark, CalendarDays } from 'lucide-react';
import Callout from '../../components/ui/Callout.jsx';
import Hero from '../../components/layout/Hero.jsx';
import KpiCard from '../../components/ui/KpiCard.jsx';
import NeedData from '../../components/ui/NeedData.jsx';
import TrenBulananChart from './TrenBulananChart.jsx';
import TrenKogolChart from './TrenKogolChart.jsx';
import KomposisiTindakanChart from './KomposisiTindakanChart.jsx';
import KomposisiTarifChart from './KomposisiTarifChart.jsx';
import DistribusiLembarChart from './DistribusiLembarChart.jsx';
import InsightCard from './InsightCard.jsx';
import LaporanWhatsApp from './LaporanWhatsApp.jsx';
import { useData } from '../../context/DataContext.jsx';
import { daftarTO, ringkas, rekapDaerahYarling, periodeBerikut } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode, selisihPersen } from '../../utils/format.js';

export default function DashboardPage({ navigate }) {
  return (
    <NeedData>
      <DashboardIsi navigate={navigate} />
    </NeedData>
  );
}

function DashboardIsi({ navigate }) {
  const { aktif, periodeAktif, periodeSebelum, rowsByPeriode, periodeUrut, settings, cekData, tanpaKcic } = useData();
  const peringatan = cekData.get(periodeAktif)?.pesan || [];
  const prevRows = periodeSebelum ? rowsByPeriode.get(periodeSebelum) : null;

  const s = useMemo(() => ringkas(aktif), [aktif]);
  const sp = useMemo(() => (prevRows ? ringkas(prevRows) : null), [prevRows]);
  const to = useMemo(() => daftarTO(aktif, settings), [aktif, settings]);
  // daerah sasaran yarling bulan depan (tingkat kecamatan, pelanggan umum non AMR)
  const yarDaerah = useMemo(
    () =>
      rekapDaerahYarling(rowsByPeriode, periodeUrut, periodeAktif, { level: 'kecamatan', jendela: settings.yarlingJendela || 6 })
        .daftar.filter((d) => !['Tidak diketahui', 'LAINNYA', '-'].includes(d.key) && d.plg > 0)
        .slice(0, Math.max(1, settings.yarlingJumlahDaerah || 3)),
    [rowsByPeriode, periodeUrut, periodeAktif, settings.yarlingJendela, settings.yarlingJumlahDaerah]
  );
  const bulanYarling = labelPeriode(periodeBerikut(periodeAktif));
  const besar = aktif.filter((r) => r.rptag >= settings.rpBesarMin);
  const tahun = +periodeAktif.slice(0, 4);
  const d = (a, b) => (sp ? selisihPersen(a, b) : undefined);
  // keterangan periode di tiap kartu: angka = posisi SATU bulan, panah = dibanding bulan sebelumnya
  const pSingkat = (p) => {
    const t = labelPeriode(p).split(' ');
    return `${t[0].slice(0, 3)} ${t[t.length - 1]}`;
  };
  const ketKartu = `${pSingkat(periodeAktif)}${sp ? ` · % vs ${pSingkat(periodeSebelum)}` : ''}`;
  const ketKartuTanpaPanah = pSingkat(periodeAktif);

  const fokusCari = () => {
    const el = document.querySelector('#cari-pelanggan input');
    el?.focus();
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="page">
      <Hero
        judul="Tunggakan & Target Operasi Pelanggan"
        deskripsi={`Data tunggakan ${labelPeriode(periodeAktif)}. Mulai dari Target Operasi untuk menentukan pelanggan yang ditindak, lalu Yarling untuk penagihan keliling.`}
        onCari={fokusCari}
        onTO={() => navigate('to')}
        stats={[
          { value: formatAngka(s.pelanggan), label: 'Pelanggan menunggak', sub: `${formatAngka(s.lembar)} lembar`, onClick: () => navigate('wilayah') },
          { value: formatRupiahSingkat(s.rptag), label: 'Total tunggakan', sub: `+ denda ${formatRupiahSingkat(s.rpbk)}`, onClick: () => navigate('rupiah-besar') },
          { value: formatAngka(to.length), label: 'Target Operasi', sub: formatRupiahSingkat(to.reduce((a, r) => a + r.rptag, 0)), onClick: () => navigate('to') },
          { value: yarDaerah[0]?.key || '-', label: `Yarling ${bulanYarling}`, sub: yarDaerah.length > 1 ? `+ ${yarDaerah.slice(1).map((d) => d.key).join(', ')}` : 'daerah sasaran', onClick: () => navigate('yarling') }
        ]}
      />

      <div className="kpi-keterangan">
        <CalendarDays size={15} />
        <span>
          Angka di kartu = posisi tunggakan <b>{labelPeriode(periodeAktif)}</b> saja (satu bulan, bukan jumlah setahun)
          {sp ? (
            <>
              . Persen merah/hijau = perubahan dibanding <b>{labelPeriode(periodeSebelum)}</b>
            </>
          ) : null}
          . Ganti bulan di kanan atas.{tanpaKcic ? ' KCIC tidak dihitung.' : ''}
        </span>
      </div>
      {peringatan.length > 0 && (
        <Callout tone="warning">
          <b>Data {labelPeriode(periodeAktif)} perlu dicek.</b> {peringatan.join(' ')} Angka bulan ini dan perubahannya kemungkinan tidak sebanding dengan bulan lain. Cek file
          bulan ini di menu Kelola Data.
        </Callout>
      )}

      <div className="grid-kpi stagger">
        <KpiCard periode={ketKartu} icon={Banknote} label="Rupiah tunggakan" value={formatRupiahSingkat(s.rptag)} sub={formatRupiah(s.rptag)} delta={d(s.rptag, sp?.rptag)} info="Jumlah kolom RPTAG semua baris di file bulan ini (belum termasuk denda RPBK). Panah = perubahan dibanding bulan sebelumnya; hijau berarti turun (bagus)." onClick={() => navigate('saldo')} />
        <KpiCard periode={ketKartu} icon={Users} label="Pelanggan (IDPEL)" value={formatAngka(s.pelanggan)} sub={`Rata-rata ${formatRupiahSingkat(s.rptag / (s.pelanggan || 1))} / plg`} delta={d(s.pelanggan, sp?.pelanggan)} info="Jumlah IDPEL unik yang masih menunggak di file bulan ini." onClick={() => navigate('kunjungan')} />
        <KpiCard periode={ketKartu} icon={Cpu} tone="warning" info="AMR = rute RBM berisi kata AMR (HAAMRT) atau daya ≥ batas di Pengaturan. Persen = porsi Rupiah dari total." label="AMR" value={formatAngka(s.amr)} sub={`${formatRupiahSingkat(s.rpAmr)} · ${formatPersen((s.rpAmr / (s.rptag || 1)) * 100)} Rp`} delta={d(s.rpAmr, sp?.rpAmr)} onClick={() => navigate('to')} />
        <KpiCard periode={ketKartu} icon={Plug} info="Semua pelanggan selain AMR. Biasanya ditagih lewat yarling / putus sementara." label="Non AMR" value={formatAngka(s.nonAmr)} sub={`${formatRupiahSingkat(s.rpNonAmr)} · ${formatPersen((s.rpNonAmr / (s.rptag || 1)) * 100)} Rp`} delta={d(s.rpNonAmr, sp?.rpNonAmr)} onClick={() => navigate('yarling')} />
        <KpiCard periode={ketKartuTanpaPanah} icon={Receipt} tone="danger" label={`Rupiah besar (≥ ${formatRupiahSingkat(settings.rpBesarMin)})`} value={formatAngka(besar.length)} sub={`${formatRupiahSingkat(besar.reduce((a, r) => a + r.rptag, 0))} · ${formatPersen((besar.reduce((a, r) => a + r.rptag, 0) / (s.rptag || 1)) * 100)} Rp`} onClick={() => navigate('rupiah-besar')} />
        <KpiCard periode={ketKartu} icon={Landmark} tone="violet" info="KOGOL 1–3 (TNI/POLRI, instansi vertikal, pemda). Ditagih lewat satuan kerja." label="Instansi / satker" value={formatAngka(s.instansi)} sub={`${formatRupiahSingkat(s.rpInstansi)} · ${formatPersen((s.rpInstansi / (s.rptag || 1)) * 100)} Rp`} delta={d(s.rpInstansi, sp?.rpInstansi)} onClick={() => navigate('instansi')} />
      </div>

      <TrenBulananChart rowsByPeriode={rowsByPeriode} tahun={tahun} />

      <TrenKogolChart rowsByPeriode={rowsByPeriode} tahun={tahun} />

      <div className="grid grid-2-even">
        <KomposisiTindakanChart rows={aktif} onPilih={(k) => navigate(k === 'yarling' ? 'yarling' : k === 'instansi' ? 'instansi' : 'to')} />
        <KomposisiTarifChart rows={aktif} />
      </div>

      <div className="grid grid-3-asym">
        <DistribusiLembarChart rows={aktif} />
        <InsightCard rows={aktif} prevRows={prevRows} periode={periodeAktif} periodePrev={periodeSebelum} />
      </div>

      <LaporanWhatsApp rows={aktif} prevRows={prevRows} periode={periodeAktif} settings={settings} daerahYarling={yarDaerah} bulanYarling={bulanYarling} />
    </div>
  );
}
