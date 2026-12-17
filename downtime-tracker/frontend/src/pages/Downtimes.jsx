import { useState } from "react";
import { useAuth } from "../auth/useAuth";
import {
  useCreateDowntime,
  useDeleteDowntime,
  useDowntimes,
  useEndDowntime,
  useReference,
} from "../api/hooks";
import {
  formatDateTime,
  formatDuration,
  periodToParams,
} from "../utils/format";
import Modal from "../components/Modal";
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

function EndDialog({ downtime, pending, error, onCancel, onSubmit }) {
  const [comment, setComment] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit(comment.trim());
  }

  return (
    <Modal title="Завершити простій" onClose={onCancel}>
      <dl className={s.facts}>
        <dt>Обладнання</dt>
        <dd>
          {downtime.equipmentName} · {downtime.lineName}
        </dd>
        <dt>Причина</dt>
        <dd>{downtime.reasonName}</dd>
        <dt>Початок</dt>
        <dd>{formatDateTime(downtime.startedAt)}</dd>
        <dt>Триває</dt>
        <dd>{formatDuration(downtime.durationSeconds)}</dd>
      </dl>

      <form onSubmit={handleSubmit}>
        <label className={s.field}>
          Коментар
          <textarea
            className={s.textarea}
            value={comment}
            maxLength={1000}
            placeholder="Що сталося і що було зроблено (необов'язково)"
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        <div className={s.counter}>{comment.length} / 1000</div>

        {error && <p className={s.error}>{error.message}</p>}

        <div className={s.dialogActions}>
          <button
            type="button"
            className={s.buttonSecondary}
            onClick={onCancel}
          >
            Скасувати
          </button>
          <button className={s.button} disabled={pending}>
            {pending ? "Завершення…" : "Завершити простій"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ downtime, pending, error, onCancel, onConfirm }) {
  return (
    <Modal title="Видалити простій?" tone="danger" onClose={onCancel}>
      <p className={s.dialogText}>
        «{downtime.equipmentName}» від {formatDateTime(downtime.startedAt)}. Дію
        не можна скасувати.
      </p>

      {error && <p className={s.error}>{error.message}</p>}

      <div className={s.dialogActions}>
        <button type="button" className={s.buttonSecondary} onClick={onCancel}>
          Скасувати
        </button>
        <button
          type="button"
          className={s.buttonDanger}
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? "Видалення…" : "Видалити"}
        </button>
      </div>
    </Modal>
  );
}

export default function Downtimes() {
  const { user } = useAuth();
  const { data: reference } = useReference();
  const end = useEndDowntime();
  const del = useDeleteDowntime();

  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [ending, setEnding] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const invalidPeriod = Boolean(
    filters.from && filters.to && filters.from > filters.to,
  );

  const params = {
    lineId: filters.lineId,
    equipmentId: filters.equipmentId,
    reasonId: filters.reasonId,
    status: filters.status,
    ...periodToParams(filters.from, filters.to),
    page,
    limit: 20,
  };
  const { data, isLoading, isError, error } = useDowntimes(params, {
    enabled: !invalidPeriod,
  });

  function setFilter(key, value) {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "lineId" ? { equipmentId: "" } : {}),
    }));
    setPage(1);
  }

  function openEnd(d) {
    end.reset();
    setEnding(d);
  }

  function submitEnd(comment) {
    end.mutate(
      { id: ending.id, comment: comment || undefined },
      { onSuccess: () => setEnding(null) },
    );
  }

  function openDelete(d) {
    del.reset();
    setDeleting(d);
  }

  function submitDelete() {
    del.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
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
        {invalidPeriod && (
          <p className={s.error} style={{ width: "100%" }}>
            Початок періоду має бути раніше за кінець
          </p>
        )}
      </div>

      {!invalidPeriod && (
        <div className={s.card}>
          {isLoading && <p>Завантаження…</p>}
          {isError && <p className={s.error}>{error.message}</p>}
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
                      <td className={s.cellWrap}>{d.equipmentName}</td>
                      <td>{d.lineName}</td>
                      <td className={s.cellWrap}>{d.reasonName}</td>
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
                      <td className={s.cellWrap}>{d.comment || "—"}</td>
                      <td className={s.cellWrap}>
                        <div className={s.actions}>
                          {canEnd(d) && (
                            <button
                              className={s.buttonSmallAccent}
                              onClick={() => openEnd(d)}
                            >
                              Завершити
                            </button>
                          )}
                          {user.role === "admin" && (
                            <button
                              className={s.buttonSmall}
                              onClick={() => openDelete(d)}
                            >
                              Видалити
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
      )}

      {ending && (
        <EndDialog
          downtime={ending}
          pending={end.isPending}
          error={end.error}
          onCancel={() => setEnding(null)}
          onSubmit={submitEnd}
        />
      )}

      {deleting && (
        <DeleteDialog
          downtime={deleting}
          pending={del.isPending}
          error={del.error}
          onCancel={() => setDeleting(null)}
          onConfirm={submitDelete}
        />
      )}
    </div>
  );
}
