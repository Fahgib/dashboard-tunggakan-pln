import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Drawer({ open, onClose, header, children }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="drawer-head">
          <button
            className="btn btn-ghost-light btn-icon"
            onClick={onClose}
            aria-label="Tutup"
            style={{ position: 'absolute', right: 16, top: 16 }}
          >
            <X size={18} />
          </button>
          {header}
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </>
  );
}
