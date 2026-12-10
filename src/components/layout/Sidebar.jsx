import logo from '../../assets/logo-pln.jpeg';
import { APP_INFO } from '../../config/settings.js';

/** Menu samping. menu: [{grup, items:[{id,label,icon,count?}]}] */
export default function Sidebar({ menu, current, onNavigate, open, counts = {} }) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Menu utama">
      <div className="brand">
        <img src={logo} alt="Logo PLN" />
        <div>
          <b>{APP_INFO.nama}</b>
          <span>{APP_INFO.subjudul} · UP3 Jatinegara</span>
        </div>
      </div>
      {menu.map((g) => (
        <nav className="nav-group" key={g.grup}>
          <div className="nav-label">{g.grup}</div>
          {g.items.map(({ id, label, icon: Icon, info }) => (
            <button
              key={id}
              title={info || label}
              className={`nav-btn ${current === id ? 'active' : ''}`}
              onClick={() => onNavigate(id)}
              aria-current={current === id ? 'page' : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
              {counts[id] !== undefined && <span className="count">{counts[id]}</span>}
            </button>
          ))}
        </nav>
      ))}
      <div className="sidebar-foot">
        Data tersimpan lokal di browser ini.
        <br />
        {APP_INFO.unit}
      </div>
    </aside>
  );
}
