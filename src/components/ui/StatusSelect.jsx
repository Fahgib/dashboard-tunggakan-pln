import { useData } from '../../context/DataContext.jsx';

/** Dropdown status tindak lanjut lapangan, tersimpan otomatis di browser. */
export default function StatusSelect({ jenis, row, options }) {
  const { getStatus, setStatus } = useData();
  const st = getStatus(jenis, row.periode, row.idpel);
  const tone = !st.status ? '' : ['lunas', 'bayar'].includes(st.status) ? 'good' : 'info';
  return (
    <select
      className={`select mini status-${tone}`}
      value={st.status || ''}
      onChange={(e) => setStatus(jenis, row.periode, row.idpel, { status: e.target.value })}
      aria-label="Status tindak lanjut"
      style={{
        padding: '5px 8px',
        fontSize: 12.5,
        borderRadius: 8,
        background: tone === 'good' ? 'var(--good-bg)' : tone === 'info' ? 'var(--info-bg)' : 'var(--surface)'
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
