import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../auth/useAuth";
import s from "./Page.module.css";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.loginWrap}>
      <form className={s.loginCard} onSubmit={handleSubmit}>
        <h1 className={s.title}>Вхід</h1>
        <label className={s.field}>
          Email
          <input
            className={s.input}
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <div className={s.field}>
          <label htmlFor="password">Пароль</label>
          <PasswordInput
            id="password"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button className={s.button} disabled={busy}>
          {busy ? "Вхід…" : "Увійти"}
        </button>
        {error && <p className={s.error}>{error}</p>}
      </form>
    </div>
  );
}
