import { useState } from "react";
import PasswordInput from "../components/PasswordInput";
import ActionDialog from "../components/ActionDialog";
import QueryError from "../components/QueryError";
import { useAuth } from "../auth/useAuth";
import {
  useCreateUser,
  useReference,
  useUpdateUser,
  useUsers,
} from "../api/hooks";
import { ROLE_LABELS } from "../utils/format";
import s from "./Page.module.css";

const emptyForm = {
  fullName: "",
  email: "",
  password: "",
  role: "line_manager",
  lineId: "",
};

export default function Users() {
  const { user: me } = useAuth();
  const referenceQuery = useReference();
  const reference = referenceQuery.data;
  const users = useUsers();
  const { data, isLoading } = users;
  const [changing, setChanging] = useState(null);
  const changeStatus = useUpdateUser();
  const create = useCreateUser();
  const update = useUpdateUser();

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const mutation = editingId ? update : create;
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
    create.reset();
    update.reset();
  }

  function startEdit(u) {
    create.reset();
    update.reset();
    setEditingId(u.id);
    setForm({
      fullName: u.fullName,
      email: u.email,
      password: "",
      role: u.role,
      lineId: u.lineId ? String(u.lineId) : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const isManager = form.role === "line_manager";
    const lineId = isManager && form.lineId ? Number(form.lineId) : null;

    if (editingId) {
      update.mutate(
        {
          id: editingId,
          fullName: form.fullName,
          role: form.role,
          lineId,
          password: form.password || undefined,
        },
        { onSuccess: reset },
      );
    } else {
      create.mutate(
        {
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          role: form.role,
          lineId,
        },
        { onSuccess: reset },
      );
    }
  }

  function toggleActive(u) {
    changeStatus.reset();
    setChanging(u);
  }

  if (referenceQuery.isError) return <QueryError query={referenceQuery} />;
  if (!reference) return <p>Завантаження…</p>;

  const isSelf = editingId === me.id;

  return (
    <div>
      <h1 className={s.title}>Користувачі</h1>

      <form className={`${s.card} ${s.form}`} onSubmit={handleSubmit}>
        <h2 className={s.cardTitle} style={{ width: "100%", margin: 0 }}>
          {editingId ? "Редагування користувача" : "Новий користувач"}
        </h2>

        <label className={s.field}>
          Ім'я
          <input
            className={s.input}
            value={form.fullName}
            onChange={(e) => set("fullName", e.target.value)}
            required
          />
        </label>
        <label className={s.field}>
          Email
          <input
            className={s.input}
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            disabled={!!editingId}
            required
          />
        </label>
        <div className={s.field}>
          <label htmlFor="new-password">
            {editingId ? "Новий пароль" : "Пароль"}
          </label>
          <PasswordInput
            id="new-password"
            key={editingId}
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            autoComplete="new-password"
            minLength={8}
            placeholder={editingId ? "Без змін" : "Мінімум 8 символів"}
            required={!editingId}
          />
        </div>
        <label className={s.field}>
          Роль
          <select
            className={s.input}
            value={form.role}
            onChange={(e) => set("role", e.target.value)}
            disabled={isSelf}
          >
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {form.role === "line_manager" && (
          <label className={s.field}>
            Лінія
            <select
              className={s.input}
              value={form.lineId}
              onChange={(e) => set("lineId", e.target.value)}
              required
            >
              <option value="">Оберіть лінію</option>
              {reference.lines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button className={s.button} disabled={mutation.isPending}>
          {mutation.isPending
            ? "Збереження…"
            : editingId
              ? "Зберегти"
              : "Створити користувача"}
        </button>
        {editingId && (
          <button type="button" className={s.buttonSecondary} onClick={reset}>
            Скасувати
          </button>
        )}
        {mutation.isError && (
          <p className={s.error} style={{ width: "100%" }}>
            {mutation.error.message}
          </p>
        )}
      </form>

      <div className={s.card}>
        {isLoading && <p>Завантаження…</p>}
        <QueryError query={users} />
        {data && (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Ім'я</th>
                  <th>Email</th>
                  <th>Роль</th>
                  <th>Лінія</th>
                  <th>Статус</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      {u.fullName}
                      {u.id === me.id ? " (ви)" : ""}
                    </td>
                    <td>{u.email}</td>
                    <td>{ROLE_LABELS[u.role]}</td>
                    <td>{u.lineName || "—"}</td>
                    <td>
                      <span
                        className={`${s.badge} ${u.isActive ? s.badgeDone : s.badgeOff}`}
                      >
                        {u.isActive ? "Активний" : "Деактивований"}
                      </span>
                    </td>
                    <td>
                      <div className={s.actions}>
                        <button
                          className={s.buttonSmallNeutral}
                          onClick={() => startEdit(u)}
                        >
                          Редагувати
                        </button>
                        {u.id !== me.id && (
                          <button
                            className={
                              u.isActive ? s.buttonSmall : s.buttonSmallNeutral
                            }
                            disabled={changeStatus.isPending}
                            onClick={() => toggleActive(u)}
                          >
                            {u.isActive ? "Деактивувати" : "Активувати"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {changing && (
        <ActionDialog
          title={
            changing.isActive
              ? "Деактивувати користувача?"
              : "Активувати користувача?"
          }
          submitLabel={changing.isActive ? "Деактивувати" : "Активувати"}
          mutation={changeStatus}
          danger={changing.isActive}
          onClose={() => setChanging(null)}
          onSubmit={() =>
            changeStatus.mutate(
              { id: changing.id, isActive: !changing.isActive },
              { onSuccess: () => setChanging(null) },
            )
          }
        >
          <p className={s.dialogText}>
            {changing.fullName} · {changing.email}
          </p>
        </ActionDialog>
      )}
    </div>
  );
}
