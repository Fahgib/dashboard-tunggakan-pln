import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { formatPersen } from '../../utils/format.js';

/** Persentase naik/turun. baik='down' artinya turun = bagus (untuk tunggakan). */
export default function Delta({ value, baik = 'down', suffix = '' }) {
  const v = Number(value) || 0;
  if (Math.abs(v) < 0.05) {
    return (
      <span className="delta flat">
        <Minus size={12} /> 0%{suffix}
      </span>
    );
  }
  const naik = v > 0;
  const bagus = baik === 'down' ? !naik : naik;
  const cls = `${naik ? 'up' : 'down'}-${bagus ? 'good' : 'bad'}`;
  return (
    <span className={`delta ${cls}`} title={naik ? 'Naik' : 'Turun'}>
      {naik ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {formatPersen(Math.abs(v))}
      {suffix}
    </span>
  );
}
