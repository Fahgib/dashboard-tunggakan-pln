import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Copy, ExternalLink, MapPin, MessageCircle, Siren, Flame, AlertTriangle } from 'lucide-react';
import Drawer from '../../components/ui/Drawer.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Card from '../../components/ui/Card.jsx';
import ChartTooltip from '../../components/ui/ChartTooltip.jsx';
import FormKunjungan from './FormKunjungan.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { axisProps, axisRp } from '../../components/ui/chartBits.jsx';
import { useData } from '../../context/DataContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { KOGOL_LABEL, TARIF_LABEL, STATUS_TO, PRIORITAS } from '../../config/settings.js';
import { rekomendasi } from '../../utils/analytics.js';
import { salinTeks } from '../../utils/exporter.js';
import { linkMaps, alamatLengkap, keteranganLokasi } from '../../utils/lokasi.js';
import { formatAngka, formatDaya, formatRupiah, formatRupiahSingkat, labelPeriode, labelPeriodeSingkat } from '../../utils/format.js';

// =====================================================================
//  DETAIL PELANGGAN (panel samping)
//  Dibuka dari kotak cari, peta, atau klik baris tabel mana pun.
//  Berisi: alamat & lokasi, skor prioritas, form hasil kunjungan,
//  rincian tagihan, riwayat, dan pesan pengingat WhatsApp.
// =====================================================================

export default function PelangganDrawer() {
  const { pelangganDibuka, bukaPelanggan } = useData();
  return (
    <Drawer open={Boolean(pelangganDibuka)} onClose={() => bukaPelanggan(null)} header={pelangganDibuka && <Header idpel={pelangganDibuka} />}>
      {pelangganDibuka && <Isi idpel={pelangganDibuka} />}
    </Drawer>
  );
}

function useDetail(idpel) {
  const { riwayatSemua: riwayat, periodeUrut, settings, aktifMap } = useData();
  return useMemo(() => {
    const h = riwayat.get(idpel);
    if (!h) return null;
    const periodes = [...h.keys()].sort();
    const terakhir = h.get(periodes[periodes.length - 1]);
    const diAktif = aktifMap.get(idpel); // sudah berisi skor, tingkat, beruntun, frek
    return {
      periodes,
      terakhir,
      diAktif,
      r: diAktif || terakhir,
      tindakan: diAktif?.tindakan || rekomendasi(terakhir, settings),
      kronis: (diAktif?.frek || 0) >= settings.kronisMinBulan,
      seri: periodeUrut.map((p) => ({ label: labelPeriodeSingkat(p), rptag: h.get(p)?.rptag ?? 0, lembar: h.get(p)?.lembar ?? 0 }))
    };
  }, [idpel, riwayat, periodeUrut, settings, aktifMap]);
}

function Header({ idpel }) {
  const d = useDetail(idpel);
  if (!d) return <h3>{idpel}</h3>;
  const { r } = d;
  const pr = d.diAktif ? PRIORITAS[d.diAktif.tingkat] : null;
  return (
    <>
      <span className="mono" style={{ color: 'var(--pln-yellow)' }}>
        IDPEL {idpel}
      </span>
      <h3>{r.nama}</h3>
      <div className="chip-row" style={{ marginTop: 10, paddingRight: 40 }}>
        {pr && <Badge tone={pr.tone}>Prioritas {pr.label}</Badge>}
        {d.kronis && <Badge tone="danger">Kronis</Badge>}
        <Badge tone={r.amr ? 'amr' : 'info'}>{r.amr ? 'AMR' : 'Non AMR'}</Badge>
        {d.diAktif?.beruntun >= 2 && <Badge tone="warning">Masih terlambat {d.diAktif.beruntun} bulan terakhir</Badge>}
        <Badge tone={d.tindakan.tone}>{d.tindakan.label}</Badge>
        {r.instansi && <Badge tone="violet">{KOGOL_LABEL[r.kogol]}</Badge>}
      </div>
    </>
  );
}

function Isi({ idpel }) {
  const d = useDetail(idpel);
  const { periodeAktif, getStatus, settings } = useData();
  const { colors } = useTheme();
  const toast = useToast();
  if (!d) return <p>Pelanggan tidak ditemukan di data.</p>;
  const { r, diAktif } = d;
  const pr = diAktif ? PRIORITAS[diAktif.tingkat] : null;

  const pesanWa = [
    `Yth. Bapak/Ibu ${r.nama},`,
    ``,
    `Kami dari PLN UP3 Jatinegara menginformasikan tagihan listrik untuk IDPEL ${r.idpel} belum terbayar sebanyak ${r.lembar} lembar dengan total ${formatRupiah(r.total)} (termasuk biaya keterlambatan).`,
    ``,
    `Mohon segera melakukan pembayaran melalui PLN Mobile, bank, atau loket resmi agar terhindar dari pemutusan aliran listrik.`,
    `Abaikan pesan ini bila sudah membayar. Terima kasih.`
  ].join('\n');

  const stTo = STATUS_TO.find((s) => s.value && s.value === getStatus('to', periodeAktif, idpel).status)?.label;

  return (
    <>
      {!diAktif && (
        <div className="callout">
          <AlertTriangle size={18} />
          <div>
            Tidak ada di data {labelPeriode(periodeAktif)} (kemungkinan sudah bayar). Data terakhir: {labelPeriode(d.periodes[d.periodes.length - 1])}.
          </div>
        </div>
      )}

      <Card>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <span style={{ width: 42, height: 42, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--info-bg)', color: 'var(--info)', flexShrink: 0 }}>
            <MapPin size={20} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="muted" style={{ fontSize: 13 }}>
              Alamat lengkap
            </div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{alamatLengkap(r)}</div>
          </div>
        </div>
        <div className="chip-row" style={{ margin: '14px 0 16px' }}>
          <a className="btn btn-primary btn-sm" href={linkMaps(r)} target="_blank" rel="noreferrer">
            <ExternalLink size={15} /> Buka lokasi di Google Maps
          </a>
          <button className="btn btn-ghost btn-sm" onClick={async () => toast((await salinTeks(alamatLengkap(r))) ? 'Alamat disalin' : 'Gagal menyalin')}>
            <Copy size={15} /> Salin alamat
          </button>
        </div>
        <div className="kv3" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <div>
            <span>Tarif</span>
            <b>{r.tarif}</b> <small className="muted">{TARIF_LABEL[r.tarif] || ''}</small>
          </div>
          <div>
            <span>Daya</span>
            <b>{formatDaya(r.daya)}</b>
          </div>
          <div>
            <span>Golongan</span>
            <b>{KOGOL_LABEL[r.kogol] || r.kogol}</b>
          </div>
          <div>
            <span>Kelurahan</span>
            <b>{r.kelurahan || '-'}</b>
          </div>
          <div>
            <span>Kecamatan</span>
            <b>{r.kecamatan || <span className="muted">{r.daerah} (dari alamat)</span>}</b>
          </div>
          <div>
            <span>RBM</span>
            <b className="mono">{r.rbm}</b>
          </div>
          <div>
            <span>Gardu</span>
            <b>{r.gardu}</b>
          </div>
          <div>
            <span>KDDK</span>
            <b className="mono">{r.kddk || '-'}</b>
          </div>
          <div>
            <span>Koordinat</span>
            <b className="mono" title={keteranganLokasi(r)}>
              {r.lat && r.lng ? `${r.lokasiPerkiraan ? '≈ ' : ''}${(+r.lat).toFixed(r.lokasiPerkiraan ? 3 : 6)}, ${(+r.lng).toFixed(r.lokasiPerkiraan ? 3 : 6)}` : '-'}
            </b>
            {r.lokasiPerkiraan && <span className="muted" style={{ fontSize: 11.5 }}>{keteranganLokasi(r)}</span>}
          </div>
          {r.satker && (
            <div style={{ gridColumn: '1 / -1' }}>
              <span>Satker</span>
              <b>{r.satker}</b>
            </div>
          )}
        </div>
      </Card>

      {diAktif && (
        <Card>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div className="skor-box" style={{ background: pr.warna }}>
              <div>
                <b>{diAktif.skor}</b>
                <small>skor</small>
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                {diAktif.tingkat === 'tinggi' ? <Siren size={18} color={pr.warna} /> : <Flame size={18} color={pr.warna} />}
                Prioritas kunjungan {pr.label}
              </div>
              <div className="chip-row" style={{ marginTop: 8 }}>
                <Badge>Masih terlambat {diAktif.beruntun} bulan</Badge>
                <Badge>
                  Terlambat {diAktif.frek} dari {diAktif.bulanData} bulan
                </Badge>
                <Badge>{diAktif.lembar} lembar</Badge>
                {diAktif.rptag >= settings.rpBesarMin && <Badge tone="danger">Rupiah besar</Badge>}
              </div>
            </div>
          </div>
        </Card>
      )}

      <FormKunjungan idpel={idpel} periode={periodeAktif} />

      <div className="grid-kpi" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        <Mini label="Tunggakan" value={formatRupiahSingkat(r.rptag)} />
        <Mini label="Denda (BK)" value={formatRupiahSingkat(r.rpbk)} />
        <Mini label="Total bayar" value={formatRupiahSingkat(r.total)} />
      </div>
      <dl className="kv">
        <dt>Rincian tagihan</dt>
        <dd>
          PTL {formatRupiah(r.rpptl)} · PJU {formatRupiah(r.rpbpju)}
          {r.rpppn ? ` · PPN ${formatRupiah(r.rpppn)}` : ''} · {r.lembar} lembar
        </dd>
        <dt>Total harus bayar</dt>
        <dd>
          <b>{formatRupiah(r.total)}</b>
        </dd>
        {stTo && (
          <>
            <dt>Status TO</dt>
            <dd>{stTo}</dd>
          </>
        )}
      </dl>

      <Card title="Riwayat tunggakan" subtitle={`Muncul di ${d.periodes.length} dari ${d.seri.length} bulan data`}>
        <div style={{ height: 200 }}>
          <ResponsiveContainer>
            <BarChart data={d.seri} margin={{ top: 18, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                {...axisProps}
                tick={{ fontSize: 10 }}
                interval={0}
                angle={d.seri.length > 12 ? -45 : 0}
                textAnchor={d.seri.length > 12 ? 'end' : 'middle'}
                height={d.seri.length > 12 ? 40 : 24}
              />
              <YAxis {...axisProps} tickFormatter={axisRp} width={60} />
              <Tooltip content={<ChartTooltip fmt={(v, p) => (v ? `${formatRupiah(v)} · ${p.payload.lembar} lbr` : 'tidak menunggak')} />} />
              <Bar dataKey="rptag" name="Tunggakan" fill={colors[0]} radius={[4, 4, 0, 0]}>
                <LabelList dataKey="lembar" position="top" fontSize={10} formatter={(v) => (v ? `${v}` : '')} className="lbl" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>
          Angka di atas batang = jumlah lembar.
        </p>
      </Card>

      <Card
        title="Pesan pengingat untuk pelanggan"
        actions={
          <button className="btn btn-primary btn-sm" onClick={async () => toast((await salinTeks(pesanWa)) ? 'Pesan disalin' : 'Gagal menyalin')}>
            <Copy size={14} /> Salin
          </button>
        }
      >
        <div className="wa-box">{pesanWa}</div>
        <div className="chip-row" style={{ marginTop: 12 }}>
          <a className="btn btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(pesanWa)}`} target="_blank" rel="noreferrer">
            <MessageCircle size={15} /> Kirim via WhatsApp
          </a>
        </div>
      </Card>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}>
        Muncul di {formatAngka(d.periodes.length)} bulan data · periode aktif {labelPeriode(periodeAktif)}
      </p>
    </>
  );
}

function Mini({ label, value }) {
  return (
    <div className="card" style={{ padding: '12px 14px', borderRadius: 16 }}>
      <div className="muted" style={{ fontSize: 12 }}>
        {label}
      </div>
      <div style={{ fontWeight: 700, fontSize: 18 }} className="num">
        {value}
      </div>
    </div>
  );
}
