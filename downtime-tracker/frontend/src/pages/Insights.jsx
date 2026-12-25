import { useMemo, useState } from "react";
import { useAnalytics, useDowntimes } from "../api/hooks";
import { useAuth } from "../auth/useAuth";
import EndDialog from "../components/EndDialog";
import QueryError from "../components/QueryError";
import Duration from "../components/Duration";
import {
  formatDateTime,
  formatDuration,
  canEndDowntime,
} from "../utils/format";
import s from "./Page.module.css";

const LEVELS = {
  high: { label: "Високий", cls: s.badgeHigh },
  medium: { label: "Середній", cls: s.badgeMedium },
  low: { label: "Низький", cls: s.badgeLow },
};

function downloadCsv(filename, headers, rows) {
  const escapeCell = (val) => `"${String(val ?? "").replaceAll('"', '""')}"`;
  const csv = [
    headers.map(escapeCell).join(";"),
    ...rows.map((row) => row.map(escapeCell).join(";")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function EquipmentDowntimeDetails({ equipmentId, period }) {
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
            <th>Коментар</th>
          </tr>
        </thead>
        <tbody>
          {items.map((d, idx) => (
            <tr key={d.id ?? idx}>
              <td>{formatDateTime(d.startedAt ?? d.startTime)}</td>
              <td>
                {(d.endedAt ?? d.endTime)
                  ? formatDateTime(d.endedAt ?? d.endTime)
                  : "Триває зараз"}
              </td>
              <td>{d.reasonName ?? d.reason?.name ?? "—"}</td>
              <td>
                {d.durationSeconds != null
                  ? formatDuration(d.durationSeconds)
                  : "—"}
              </td>
              <td>{d.comment ?? "—"}</td>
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

export default function Insights({ period }) {
  const analytics = useAnalytics(period);
  const { data, isLoading, isFetching } = analytics;
  const { user } = useAuth();
  const [ending, setEnding] = useState(null);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [onlyActiveAnomalies, setOnlyActiveAnomalies] = useState(false);

  const filteredRanking = useMemo(() => {
    if (!data?.ranking) return [];
    const q = search.trim().toLowerCase();
    return data.ranking.filter((r) => {
      if (q) {
        const hay =
          `${r.equipmentName ?? ""} ${r.lineName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, search]);

  const filteredAnomalies = useMemo(() => {
    if (!data?.anomalies) return [];
    const q = search.trim().toLowerCase();
    return data.anomalies.filter((a) => {
      if (onlyActiveAnomalies && !a.isActive) return false;
      if (q) {
        const hay =
          `${a.equipmentName ?? ""} ${a.reasonName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, onlyActiveAnomalies, search]);

  if (isLoading) return <p>Завантаження аналітики…</p>;
  if (analytics.isError) return <QueryError query={analytics} />;

  const toggleRow = (equipmentId) => {
    setExpandedId((prev) => (prev === equipmentId ? null : equipmentId));
  };

  const handleExport = () => {
    downloadCsv(
      "analytics-ranking.csv",
      [
        "#",
        "Обладнання",
        "Лінія",
        "Простоїв",
        "Тривалість (сек)",
        "Оцінка",
        "Рівень",
      ],
      filteredRanking.map((r) => [
        r.rank,
        r.equipmentName,
        r.lineName,
        r.count,
        r.totalSeconds,
        r.score,
        LEVELS[r.level]?.label ?? r.level,
      ]),
    );
  };

  return (
    <>
      <div className={`${s.card} ${s.form}`}>
        <label className={s.field}>
          <span>Пошук</span>
          <input
            type="search"
            className={s.input}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Обладнання або причина…"
          />
        </label>

        <button
          type="button"
          className={s.buttonSecondary}
          onClick={handleExport}
          disabled={!filteredRanking.length}
        >
          Експорт рейтингу (CSV)
        </button>

        {isFetching && <span className={s.muted}>Оновлення…</span>}
      </div>

      <div className={s.card}>
        <h2 className={s.cardTitle}>Рейтинг проблемності обладнання</h2>
        <p className={s.hint}>
          Оцінка 0-100: 50% кількість простоїв і 50% сумарна тривалість
          (відносно найгіршого обладнання за період). Клікніть рядок, щоб
          переглянути простої обладнання.
        </p>

        {filteredRanking.length === 0 ? (
          <p className={s.muted}>Немає даних за вибраний період або фільтр.</p>
        ) : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Обладнання</th>
                  <th>Лінія</th>
                  <th>Простоїв</th>
                  <th>Тривалість</th>
                  <th>Оцінка</th>
                  <th>Рівень</th>
                </tr>
              </thead>
              <tbody>
                {filteredRanking.map((r) => {
                  const levelMeta = LEVELS[r.level] ?? {
                    label: r.level,
                    cls: "",
                  };
                  const isExpanded = expandedId === r.equipmentId;

                  return (
                    <FragmentRow
                      key={r.equipmentId}
                      r={r}
                      levelMeta={levelMeta}
                      isExpanded={isExpanded}
                      onToggle={() => toggleRow(r.equipmentId)}
                      period={period}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={s.card}>
        <h2 className={s.cardTitle}>Аномально довгі простої</h2>
        <p className={s.hint}>
          Для порівняння потрібно від 5 завершених простоїв за всю історію
          вибраного обладнання та причини або, якщо даних мало, за причиною в
          межах вибраних фільтрів. Застосовано метод міжквартильного розмаху.
        </p>

        <label className={s.field} style={{ marginBottom: 14 }}>
          <span>
            <input
              type="checkbox"
              checked={onlyActiveAnomalies}
              onChange={(e) => setOnlyActiveAnomalies(e.target.checked)}
            />{" "}
            Лише активні простої
          </span>
        </label>

        {filteredAnomalies.length === 0 ? (
          <p className={s.muted}>Аномалій не виявлено.</p>
        ) : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Обладнання</th>
                  <th>Причина</th>
                  <th>Тривалість</th>
                  <th>Типова (медіана)</th>
                  <th>У скільки разів більше</th>
                  <th>Статус</th>
                  <th>Дія</th>
                </tr>
              </thead>
              <tbody>
                {filteredAnomalies.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {a.equipmentName} · {a.lineName}
                    </td>
                    <td>{a.reasonName}</td>
                    <td>
                      <Duration downtime={a} />
                    </td>
                    <td>
                      {formatDuration(a.medianSeconds)}
                      {a.baseline === "reason" ? " (за причиною)" : ""}
                    </td>
                    <td>×{a.ratio.toLocaleString("uk-UA")}</td>
                    <td>{a.isActive ? "Триває зараз" : "Завершений"}</td>
                    <td>
                      {canEndDowntime(user, a) ? (
                        <div className={s.actions}>
                          <button
                            type="button"
                            className={s.buttonSmallAccent}
                            onClick={() => setEnding(a)}
                          >
                            Завершити
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {ending && canEndDowntime(user, ending) && (
        <EndDialog downtime={ending} onClose={() => setEnding(null)} />
      )}
    </>
  );
}

function FragmentRow({ r, levelMeta, isExpanded, onToggle, period }) {
  return (
    <>
      <tr onClick={onToggle} style={{ cursor: "pointer" }}>
        <td>{r.rank}</td>
        <td>
          <button className={s.link} aria-expanded={isExpanded}>
            {r.equipmentName}
          </button>
        </td>
        <td>{r.lineName}</td>
        <td>{r.count}</td>
        <td>{formatDuration(r.totalSeconds)}</td>
        <td>{r.score}</td>
        <td>
          <span className={`${s.badge} ${levelMeta.cls}`}>
            {levelMeta.label}
          </span>
        </td>
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={7}>
            <EquipmentDowntimeDetails
              equipmentId={r.equipmentId}
              period={period}
            />
          </td>
        </tr>
      )}
    </>
  );
}
