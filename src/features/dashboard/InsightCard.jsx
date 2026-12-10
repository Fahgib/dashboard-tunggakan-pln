import { useMemo } from 'react';
import { Lightbulb } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import { mutasi, pareto, rekapPer } from '../../utils/analytics.js';
import { formatAngka, formatPersen, formatRupiahSingkat, labelPeriode, selisihPersen } from '../../utils/format.js';

/** Kesimpulan otomatis dalam kalimat sederhana untuk briefing pagi. */
export default function InsightCard({ rows, prevRows, periode, periodePrev, onNav }) {
  const poin = useMemo(() => {
    const out = [];
    const total = rows.reduce((a, r) => a + r.rptag, 0);
    if (prevRows?.length) {
      const totalPrev = prevRows.reduce((a, r) => a + r.rptag, 0);
      const d = selisihPersen(total, totalPrev);
      out.push({
        t: `Tunggakan ${d > 0 ? 'naik' : 'turun'} ${formatPersen(Math.abs(d))} dibanding ${labelPeriode(periodePrev)} (${formatRupiahSingkat(totalPrev)} → ${formatRupiahSingkat(total)}).`,
        nav: 'perbandingan'
      });
      const m = mutasi(prevRows, rows);
      out.push({
        t: `${formatAngka(m.baru.length)} pelanggan baru menunggak, ${formatAngka(m.keluar.length)} pelanggan sudah keluar dari daftar (lunas) sejak bulan lalu.`,
        nav: 'mutasi'
      });
    }
    const pr = pareto(rows);
    out.push({
      t: `${formatAngka(pr.pelanggan80)} pelanggan (${formatPersen(pr.persen80)}) menyumbang 80% Rupiah tunggakan. Fokus penagihan ke mereka dulu.`,
      nav: 'rupiah-besar'
    });
    const rbm = rekapPer(rows, (r) => r.rbm)[0];
    if (rbm) out.push({ t: `Rute RBM ${rbm.key} punya tunggakan terbesar: ${formatRupiahSingkat(rbm.rptag)} dari ${formatAngka(rbm.pelanggan)} pelanggan.`, nav: 'wilayah' });
    const kronis = rows.filter((r) => r.beruntun >= 6).length;
    if (kronis) out.push({ t: `${formatAngka(kronis)} pelanggan sudah menunggak 6 bulan berturut-turut atau lebih.`, nav: 'kronis' });
    const amrRp = rows.filter((r) => r.amr).reduce((a, r) => a + r.rptag, 0);
    out.push({
      t: `Pelanggan AMR = ${formatPersen((amrRp / (total || 1)) * 100)} dari Rupiah tunggakan; bisa ditindak cepat lewat shunt trip.`,
      nav: 'to'
    });
    return out;
  }, [rows, prevRows, periodePrev]);

  return (
    <Card title="Poin penting bulan ini" subtitle={`Dibuat otomatis dari data ${labelPeriode(periode)}`}>
      <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 12 }}>
        {poin.map((p, i) => (
          <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14 }}>
            <Lightbulb size={17} style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 2 }} />
            <span>
              {p.t}{' '}
              <a href={`#/${p.nav}`} style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                Lihat
              </a>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
