import { Link } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../auth/useAuth";
import {
  useCreateDowntime,
  useDeleteDowntime,
  useDowntimes,
  useRestoreDowntime,
  useReference,
} from "../api/hooks";
import {
  formatDateTime,
  formatDuration,
  canEndDowntime,
  periodToParams,
} from "../utils/format";
import QueryError from "../components/QueryError";
import ActionDialog from "../components/ActionDialog";
import Duration from "../components/Duration";
import EndDialog from "../components/EndDialog";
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
  const referenceQuery = useReference();
  const reference = referenceQuery.data;
  const del = useDeleteDowntime();
  const restore = useRestoreDowntime();
  const [archive, setArchive] = useState(false);
  const action = archive ? restore : del;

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
    archive,
    limit: 20,
  };
  const history = useDowntimes(params, {
    enabled: !invalidPeriod,
  });

  const { data, isLoading } = history;

  function setFilter(key, value) {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "lineId" ? { equipmentId: "" } : {}),
    }));
    setPage(1);
  }

  function openArchiveAction(record) {
    action.reset();
    setDeleting(record);
  }

  function submitArchiveAction() {
    action.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        if (data.items.length === 1 && page > 1) setPage(page - 1);
      },
    });
  }

  const canCreate = ["line_manager", "admin"].includes(user.role);
  if (referenceQuery.isError) return <QueryError query={referenceQuery} />;
  if (!reference) return <p>Завантаження…</p>;

  const filterEquipment = filters.lineId
    ? reference.equipment.filter((e) => String(e.lineId) === filters.lineId)
    : reference.equipment;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div>
      <div className={s.heading}>
        <h1 className={s.title}>
          {archive ? "Архів простоїв" : "Простої обладнання"}
        </h1>
        {user.role === "admin" && (
          <button
            className={s.buttonSecondary}
            onClick={() => {
              setPage(1);
              setFilters(emptyFilters);
              setArchive(!archive);
            }}
          >
            {archive ? "До простоїв" : "Архів"}
          </button>
        )}
      </div>
      <p className={s.hint}>
        {archive
          ? "Тривалість активного простою в архіві зафіксована на момент видалення. Відновлення врахує весь час від початку."
          : "Київський час. Дані оновлюються кожні 30 секунд."}
      </p>
      {canCreate && !archive && (
        <RegisterForm user={user} reference={reference} />
      )}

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
          <QueryError query={history} />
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
                    <th>{archive ? "Видалено" : "Статус"}</th>
                    <th>Коментар</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((d) => (
                    <tr key={d.id}>
                      <td className={s.cellWrap}>
                        <Link
                          className={s.link}
                          to={"/equipment/" + d.equipmentId}
                        >
                          {d.equipmentName}
                        </Link>
                        {d.requestId && (
                          <div className={s.muted}>Заявка №{d.requestId}</div>
                        )}
                      </td>
                      <td>{d.lineName}</td>
                      <td className={s.cellWrap}>{d.reasonName}</td>
                      <td>{formatDateTime(d.startedAt)}</td>
                      <td>{formatDateTime(d.endedAt)}</td>
                      <td>
                        <Duration downtime={d} />
                        {d.repairSeconds != null && (
                          <div className={s.muted}>
                            Ремонт: {formatDuration(d.repairSeconds)}
                          </div>
                        )}
                        {d.isActive && !archive ? " (триває)" : ""}
                      </td>
                      <td>
                        {archive ? (
                          formatDateTime(d.deletedAt)
                        ) : (
                          <span
                            className={`${s.badge} ${d.isActive ? s.badgeActive : s.badgeDone}`}
                          >
                            {d.isActive ? "Активний" : "Завершений"}
                          </span>
                        )}
                      </td>
                      <td className={s.cellWrap}>{d.comment || "—"}</td>
                      <td className={s.cellWrap}>
                        <div className={s.actions}>
                          {canEndDowntime(user, d) && (
                            <button
                              className={s.buttonSmallAccent}
                              onClick={() => setEnding(d)}
                            >
                              Завершити
                            </button>
                          )}
                          {user.role === "admin" && (
                            <button
                              className={s.buttonSmall}
                              onClick={() => openArchiveAction(d)}
                            >
                              {archive ? "Відновити" : "Видалити"}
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

      {ending && canEndDowntime(user, ending) && (
        <EndDialog downtime={ending} onClose={() => setEnding(null)} />
      )}
      {deleting && user.role === "admin" && (
        <ActionDialog
          title={
            archive ? "Відновити простій?" : "Перемістити простій в архів?"
          }
          submitLabel={archive ? "Відновити" : "Видалити"}
          danger={!archive}
          mutation={action}
          onClose={() => setDeleting(null)}
          onSubmit={submitArchiveAction}
        >
          <p className={s.dialogText}>
            «{deleting.equipmentName}» від {formatDateTime(deleting.startedAt)}.
            {archive
              ? " Запис знову з’явиться в історії."
              : " Запис можна буде відновити в архіві."}
          </p>
        </ActionDialog>
      )}
    </div>
  );
}
