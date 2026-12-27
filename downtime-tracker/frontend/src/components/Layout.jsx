import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { ROLE_LABELS } from "../utils/format";
import Icon from "./Icon";
import s from "./Layout.module.css";

const linkClass = ({ isActive }) =>
  isActive ? `${s.link} ${s.active}` : s.link;

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const isAdmin = user.role === "admin";
  const [logoutError, setLogoutError] = useState("");
  async function signOut() {
    setLogoutError("");
    try {
      await logout();
    } catch {
      setLogoutError("Не вдалося завершити сеанс. Повторіть вихід.");
    }
  }

  return (
    <div className={s.shell}>
      <aside className={s.sidebar}>
        <div className={s.brand}>
          <span className={s.brandMark}>
            <Icon name="plant" size={20} />
          </span>
          <span className={s.brandName}>Облік простоїв</span>
        </div>

        <nav className={s.nav}>
          <span className={s.navGroup}>Робота</span>
          <NavLink to="/" end className={linkClass}>
            <Icon name="grid" />
            Огляд
          </NavLink>
          <NavLink to="/downtimes" className={linkClass}>
            <Icon name="clock" />
            Простої
          </NavLink>
          <NavLink to="/anomalies" className={linkClass}>
            <Icon name="wave" />
            Аномалії
          </NavLink>
          <NavLink to="/stats" className={linkClass}>
            <Icon name="chart" />
            Статистика
          </NavLink>

          {isAdmin && (
            <>
              <span className={s.navGroup}>Адміністрування</span>
              <NavLink to="/users" className={linkClass}>
                <Icon name="users" />
                Користувачі
              </NavLink>
              <NavLink to="/catalog" className={linkClass}>
                <Icon name="book" />
                Довідники
              </NavLink>
            </>
          )}
        </nav>

        <div className={s.user}>
          <div className={s.userName}>{user.fullName}</div>
          <div className={s.userRole}>{ROLE_LABELS[user.role]}</div>
          {logoutError && <span role="alert">{logoutError}</span>}
          <button className={s.logout} onClick={signOut}>
            <Icon name="logout" size={16} />
            Вийти
          </button>
        </div>
      </aside>

      <main className={s.main}>
        <Outlet />
      </main>
    </div>
  );
}
