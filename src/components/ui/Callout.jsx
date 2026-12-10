import { Info, AlertTriangle } from 'lucide-react';

export default function Callout({ tone = 'info', children }) {
  const Icon = tone === 'warning' ? AlertTriangle : Info;
  return (
    <div className={`callout ${tone}`}>
      <Icon size={18} />
      <div>{children}</div>
    </div>
  );
}
