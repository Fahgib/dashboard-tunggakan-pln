import Badge from './Badge.jsx';
import { formatAngka, formatDaya, formatRupiah } from '../../utils/format.js';
import { KOGOL_LABEL } from '../../config/settings.js';

// Definisi kolom tabel yang sering dipakai di banyak halaman.
// Pakai: columns={[K.no, K.idpel, K.pelanggan, K.tarifDaya, K.rptag]}

export const K = {
  no: { key: '__no', label: 'No', sortable: false, export: false, print: false, align: 'center' },
  idpel: { key: 'idpel', label: 'IDPEL', render: (r) => <span className="mono">{r.idpel}</span> },
  pelanggan: {
    key: 'nama',
    label: 'Nama',
    render: (r) => (
      <div className="nama">
        {r.nama}
        <span className="sub" title={r.alamat}>
          {r.alamat}
        </span>
      </div>
    )
  },
  alamat: { key: 'alamat', label: 'Alamat', hidden: true }, // hanya untuk ekspor/cetak
  tarifDaya: {
    key: 'daya',
    label: 'Tarif/Daya',
    value: (r) => r.daya,
    printValue: (r) => `${r.tarif}/${formatDaya(r.daya)}`,
    exportValue: (r) => `${r.tarif}/${r.daya}${r.amr ? ' (AMR)' : ''}`,
    render: (r) => (
      <span style={{ whiteSpace: 'nowrap' }}>
        {r.tarif} · {formatDaya(r.daya)} {r.amr && <Badge tone="amr">AMR</Badge>}
      </span>
    )
  },
  tarif: { key: 'tarif', label: 'Tarif' },
  daya: { key: 'daya', label: 'Daya (VA)', align: 'right', printValue: (r) => formatAngka(r.daya), render: (r) => formatAngka(r.daya) },
  rbm: { key: 'rbm', label: 'RBM', render: (r) => <span className="mono">{r.rbm}</span> },
  gardu: { key: 'gardu', label: 'Gardu' },
  daerah: { key: 'daerah', label: 'Daerah' },
  lembar: { key: 'lembar', label: 'Lembar', align: 'center', render: (r) => <LembarBadge n={r.lembar} /> },
  beruntun: {
    key: 'beruntun',
    label: 'Bln beruntun',
    align: 'center',
    render: (r) => <span className="num">{r.beruntun}</span>
  },
  rptag: {
    key: 'rptag',
    label: 'Rp Tunggakan',
    align: 'right',
    printValue: (r) => formatRupiah(r.rptag),
    render: (r) => <strong className="num">{formatRupiah(r.rptag)}</strong>
  },
  rpbk: { key: 'rpbk', label: 'Rp Denda (BK)', align: 'right', printValue: (r) => formatRupiah(r.rpbk), render: (r) => <span className="num">{formatRupiah(r.rpbk)}</span> },
  total: { key: 'total', label: 'Total + BK', align: 'right', printValue: (r) => formatRupiah(r.total), render: (r) => <span className="num">{formatRupiah(r.total)}</span> },
  kogol: { key: 'kogol', label: 'Golongan', value: (r) => KOGOL_LABEL[r.kogol] || `KOGOL ${r.kogol}` },
  tindakan: {
    key: 'tindakan',
    label: 'Rekomendasi',
    value: (r) => r.tindakan?.label,
    render: (r) => <Badge tone={r.tindakan?.tone}>{r.tindakan?.label}</Badge>
  },
  skor: {
    key: 'skor',
    label: 'Skor',
    render: (r) => (
      <span className="skor" title="Skor prioritas 0-100">
        <span className="num" style={{ width: 24, textAlign: 'right' }}>
          {r.skor}
        </span>
        <span className="skor-bar">
          <i style={{ width: `${r.skor}%` }} />
        </span>
      </span>
    )
  }
};

export function LembarBadge({ n }) {
  const tone = n >= 3 ? 'danger' : n === 2 ? 'warning' : 'info';
  return <Badge tone={tone}>{n}</Badge>;
}
