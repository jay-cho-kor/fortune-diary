import { NavLink } from 'react-router-dom';
import './BottomNav.css';

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="메인 메뉴">
      <NavLink to="/today" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
        <span className="nav-icon" aria-hidden="true">☀️</span>
        <span className="nav-label">오늘</span>
      </NavLink>
      <NavLink to="/history" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
        <span className="nav-icon" aria-hidden="true">📋</span>
        <span className="nav-label">기록</span>
      </NavLink>
    </nav>
  );
}
