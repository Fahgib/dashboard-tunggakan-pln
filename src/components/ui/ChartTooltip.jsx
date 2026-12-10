/**
 * Tooltip grafik seragam.
 * fmt: fungsi format nilai; persenDari: jika diisi (total), tampilkan juga persentase
 */
export default function ChartTooltip({ active, payload, label, fmt = (v) => v, labelFmt = (l) => l, extra }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <b>{labelFmt(label, payload)}</b>
      {payload.map((p) => (
        <div className="tip-row" key={p.dataKey + p.name}>
          <span>
            <i style={{ background: p.color || p.payload?.fill }} />
            {p.name}
          </span>
          <strong className="num">{fmt(p.value, p)}</strong>
        </div>
      ))}
      {extra && extra(payload)}
    </div>
  );
}
