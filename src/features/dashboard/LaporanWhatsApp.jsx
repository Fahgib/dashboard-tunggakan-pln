import { useMemo } from 'react';
import { Copy } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { salinTeks } from '../../utils/exporter.js';
import { daftarTO, ringkas } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiah, formatRupiahSingkat, labelPeriode, selisihPersen } from '../../utils/format.js';

/** Teks laporan singkat siap tempel ke grup WhatsApp. */
export default function LaporanWhatsApp({ rows, prevRows, periode, settings, daerahYarling = [], bulanYarling = '' }) {
  const toast = useToast();
  const teks = useMemo(() => {
    const s = ringkas(rows);
    const to = daftarTO(rows, settings);
    const besar = rows.filter((r) => r.rptag >= settings.rpBesarMin);
    let delta = '';
    if (prevRows?.length) {
      const d = selisihPersen(s.rptag, ringkas(prevRows).rptag);
      delta = ` (${d > 0 ? 'naik' : 'turun'} ${formatPersen(Math.abs(d))} dari bulan lalu)`;
    }
    return [
      `*LAPORAN TUNGGAKAN ${labelPeriode(periode).toUpperCase()}*`,
      `*PLN UP3 Jatinegara*`,
      ``,
      `Total tunggakan : *${formatRupiah(s.rptag)}*${delta}`,
      `Pelanggan       : *${formatAngka(s.pelanggan)} IDPEL* / ${formatAngka(s.lembar)} lembar`,
      `• AMR           : ${formatAngka(s.amr)} plg · ${formatRupiah(s.rpAmr)}`,
      `• Non AMR       : ${formatAngka(s.nonAmr)} plg · ${formatRupiah(s.rpNonAmr)}`,
      `• Instansi      : ${formatAngka(s.instansi)} plg · ${formatRupiah(s.rpInstansi)}`,
      ``,
      `*Rencana tindak lanjut*`,
      `• Target Operasi : ${formatAngka(to.length)} plg · ${formatRupiah(to.reduce((a, r) => a + r.rptag, 0))}`,
      `• Yarling ${bulanYarling}: ${daerahYarling.length ? daerahYarling.map((d) => `${d.key} (${formatAngka(d.plg)} plg · ${formatRupiahSingkat(d.rp)})`).join(', ') : '-'}`,
      `• Rupiah besar   : ${formatAngka(besar.length)} plg · ${formatRupiah(besar.reduce((a, r) => a + r.rptag, 0))}`,
      ``,
      `_Dashboard Monitoring Tunggakan UP3 Jatinegara_`
    ].join('\n');
  }, [rows, prevRows, periode, settings, daerahYarling, bulanYarling]);

  return (
    <Card
      title="Laporan singkat WhatsApp"
      subtitle="Salin lalu tempel ke grup"
      actions={
        <button
          className="btn btn-primary btn-sm"
          onClick={async () => toast((await salinTeks(teks)) ? 'Laporan disalin' : 'Gagal menyalin', 'ok')}
        >
          <Copy size={15} /> Salin
        </button>
      }
    >
      <div className="wa-box">{teks}</div>
    </Card>
  );
}
