import { useState } from "react";
import { useAuth } from "../auth/useAuth";
import {
  useCreateDowntime,
  useDowntimes,
  useEndDowntime,
  useReference,
} from "../api/hooks";
import {
  formatDateTime,
  formatDuration,
  periodToParams,
} from "../utils/format";
import s from "./Page.module.css";

const emptyFilters = {
  lineId: "",
  equipmentId: "",
  reasonId: "",
  status: "",
  from: "",
  to: "",
};

function RegisterForm({ user, reference }) {
  const create = useCreateDowntime();
  const [lineId, setLineId] = useState(
    user.role === "line_manager" ? String(user.lineId) : "",
  );
  const [equipmentId, setEquipmentId] = useState("");
  const [reasonId, setReasonId] = useState("");

  const equipment = reference.equipment.filter(
    (e) => String(e.lineId) === lineId,
  );

  function handleSubmit(e) {
    e.preventDefault();
    create.mutate(
      { equipmentId: Number(equipmentId), reasonId: Number(reasonId) },
      {
        onSuccess: () => {
          setEquipmentId("");
          setReasonId("");
        },
      },
    );
  }

  return (
    <form className={`${s.card} ${s.form}`} onSubmit={handleSubmit}>
      <label className={s.field}>
        Лінія
        <select
          className={s.input}
          value={lineId}
          disabled={user.role === "line_manager"}
          onChange={(e) => {
            setLineId(e.target.value);
            setEquipmentId("");
          }}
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
      <label className={s.field}>
        Обладнання
        <select
          className={s.input}
          value={equipmentId}
          onChange={(e) => setEquipmentId(e.target.value)}
          required
          disabled={!lineId}
        >
          <option value="">Оберіть обладнання</option>
          {equipment.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </label>
      <label className={s.field}>
        Причина
        <select
          className={s.input}
          value={reasonId}
          onChange={(e) => setReasonId(e.target.value)}
          required
        >
          <option value="">Оберіть причину</option>
          {reference.reasons.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <button className={s.button} disabled={create.isPending}>
        {create.isPending ? "Реєстрація…" : "Зареєструвати простій"}
      </button>
      {create.isError && (
        <p className={s.error} style={{ width: "100%" }}>
          {create.error.message}
        </p>
      )}
    </form>
  );
}

export default function Downtimes() {
  const { user } = useAuth();
  const { data: reference } = useReference();
  const end = useEndDowntime();

  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);

  const params = {
    lineId: filters.lineId,
    equipmentId: filters.equipmentId,
    reasonId: filters.reasonId,
    status: filters.status,
    ...periodToParams(filters.from, filters.to),
    page,
    limit: 20,
  };
  const { data, isLoading, isError, error } = useDowntimes(params);

  function setFilter(key, value) {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "lineId" ? { equipmentId: "" } : {}),
    }));
    setPage(1);
  }

  function handleEnd(d) {
    const comment = window.prompt(
      `Завершити простій «${d.equipmentName}».\nКоментар (необов'язково):`,
      "",
    );
    if (comment === null) return; // натиснули «Скасувати»
    end.mutate({ id: d.id, comment: comment.trim() || undefined });
  }

  const canCreate = ["line_manager", "admin"].includes(user.role);
  const canEnd = (d) =>
    d.isActive && (user.role !== "line_manager" || d.lineId === user.lineId);

  if (!reference) return <p>Завантаження…</p>;

  const filterEquipment = filters.lineId
    ? reference.equipment.filter((e) => String(e.lineId) === filters.lineId)
    : reference.equipment;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div>
      <h1 className={s.title}>Простої обладнання</h1>

      {canCreate && <RegisterForm user={user} reference={reference} />}

      <div className={`${s.card} ${s.form}`}>
        <label className={s.field}>
          Лінія
          <select
            className={s.input}
            value={filters.lineId}
            onChange={(e) => setFilter("lineId", e.target.value)}
          >
            <option value="">Усі</option>
            {reference.lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className={s.field}>
          Обладнання
          <select
            className={s.input}
            value={filters.equipmentId}
            onChange={(e) => setFilter("equipmentId", e.target.value)}
          >
            <option value="">Усе</option>
            {filterEquipment.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label className={s.field}>
          Причина
          <select
            className={s.input}
            value={filters.reasonId}
            onChange={(e) => setFilter("reasonId", e.target.value)}
          >
            <option value="">Усі</option>
            {reference.reasons.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label className={s.field}>
          Статус
          <select
            className={s.input}
            value={filters.status}
            onChange={(e) => setFilter("status", e.target.value)}
          >
            <option value="">Усі</option>
            <option value="active">Активні</option>
            <option value="finished">Завершені</option>
          </select>
        </label>
        <label className={s.field}>
          Початок від
          <input
            className={s.input}
            type="date"
            value={filters.from}
            onChange={(e) => setFilter("from", e.target.value)}
          />
        </label>
        <label className={s.field}>
          Початок до
          <input
            className={s.input}
            type="date"
            value={filters.to}
            onChange={(e) => setFilter("to", e.target.value)}
          />
        </label>
        <button
          className={s.buttonSecondary}
          onClick={() => {
            setFilters(emptyFilters);
            setPage(1);
          }}
        >
          Скинути
        </button>
      </div>

      <div className={s.card}>
        {isLoading && <p>Завантаження…</p>}
        {isError && <p className={s.error}>{error.message}</p>}
        {end.isError && <p className={s.error}>{end.error.message}</p>}
        {data && data.items.length === 0 && (
          <p className={s.muted}>Записів не знайдено.</p>
        )}
        {data && data.items.length > 0 && (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Обладнання</th>
                  <th>Лінія</th>
                  <th>Причина</th>
                  <th>Початок</th>
                  <th>Завершення</th>
                  <th>Тривалість</th>
                  <th>Статус</th>
                  <th>Коментар</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((d) => (
                  <tr key={d.id}>
                    <td>{d.equipmentName}</td>
                    <td>{d.lineName}</td>
                    <td>{d.reasonName}</td>
                    <td>{formatDateTime(d.startedAt)}</td>
                    <td>{formatDateTime(d.endedAt)}</td>
                    <td>
                      {formatDuration(d.durationSeconds)}
                      {d.isActive ? " (триває)" : ""}
                    </td>
                    <td>
                      <span
                        className={`${s.badge} ${d.isActive ? s.badgeActive : s.badgeDone}`}
                      >
                        {d.isActive ? "Активний" : "Завершений"}
                      </span>
                    </td>
                    <td>{d.comment || "—"}</td>
                    <td>
                      {canEnd(d) && (
                        <button
                          className={s.buttonSmall}
                          disabled={end.isPending}
                          onClick={() => handleEnd(d)}
                        >
                          Завершити
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <div className={s.pager}>
            <button
              className={s.buttonSecondary}
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Назад
            </button>
            <span className={s.muted}>
              Сторінка {page} з {totalPages} · всього {data.total}
            </span>
            <button
              className={s.buttonSecondary}
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Далі
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
