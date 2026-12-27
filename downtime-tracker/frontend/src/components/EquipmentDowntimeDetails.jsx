import { useState } from "react";
import { useDowntimes } from "../api/hooks";
import QueryError from "./QueryError";
import { formatDateTime, formatDuration } from "../utils/format";
import s from "../pages/Page.module.css";
export default function EquipmentDowntimeDetails({ equipmentId, period }) {
  const [page, setPage] = useState(1);
  const details = useDowntimes({
    ...period,
    equipmentId,
    status: "finished",
    basis: "ended",
    page,
    limit: 10,
  });
  if (details.isLoading)
    return <p className={s.muted}>Завантаження простоїв обладнання…</p>;
  if (details.isError) return <QueryError query={details} />;

  const { items, total, limit } = details.data;
  if (items.length === 0 && page === 1) {
    return (
      <p className={s.muted}>Деталізованих записів за період не знайдено.</p>
    );
  }

  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Початок</th>
            <th>Закінчення</th>
            <th>Причина</th>
            <th>Тривалість</th>
            <th>Заявка</th>
            <th>Час ремонту</th>
            <th>Коментар</th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.id}>
              <td>{formatDateTime(d.startedAt)}</td>
              <td>{formatDateTime(d.endedAt)}</td>
              <td>{d.reasonName}</td>
              <td>{formatDuration(d.durationSeconds)}</td>
              <td>{d.requestId ? "№" + d.requestId : "—"}</td>
              <td>
                {d.repairSeconds != null
                  ? formatDuration(d.repairSeconds)
                  : "—"}
              </td>
              <td className={s.cellWrap}>{d.comment ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {total > limit || page > 1 ? (
        <div className={s.pager}>
          <button
            className={s.buttonSecondary}
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Назад
          </button>
          <span>
            {page} / {Math.max(1, Math.ceil(total / limit))}
          </span>
          <button
            className={s.buttonSecondary}
            disabled={page * limit >= total}
            onClick={() => setPage(page + 1)}
          >
            Далі
          </button>
        </div>
      ) : null}
    </div>
  );
}
