import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { ROLE_LABELS } from "../utils/format";
import s from "./Layout.module.css";

const linkClass = ({ isActive }) =>
  isActive ? `${s.link} ${s.active}` : s.link;

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div>
      <header className={s.header}>
        <strong className={s.brand}>Облік простоїв</strong>
        <nav className={s.nav}>
          <NavLink to="/" end className={linkClass}>
            Простої
          </NavLink>
          <NavLink to="/stats" className={linkClass}>
            Статистика
          </NavLink>
          {user.role === "admin" && (
            <NavLink to="/users" className={linkClass}>
              Користувачі
            </NavLink>
          )}
        </nav>
        <div className={s.user}>
          <span>
            {user.fullName} · {ROLE_LABELS[user.role]}
          </span>
          <button className={s.logout} onClick={logout}>
            Вийти
          </button>
        </div>
      </header>
      <main className={s.main}>
        <Outlet />
      </main>
    </div>
  );
}
