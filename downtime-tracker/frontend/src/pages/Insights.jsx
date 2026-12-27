import { useMemo, useState } from "react";
import { useAnalytics } from "../api/hooks";
import { Link } from "react-router-dom";
import QueryError from "../components/QueryError";
import EquipmentDowntimeDetails from "../components/EquipmentDowntimeDetails";
import { downloadCsv } from "../utils/export";
import { formatDuration, shiftDay } from "../utils/format";
import s from "./Page.module.css";

const LEVELS = {
  high: { label: "Високий", cls: s.badgeHigh },
  medium: { label: "Середній", cls: s.badgeMedium },
  low: { label: "Низький", cls: s.badgeLow },
};

export default function Insights({ period }) {
  const analytics = useAnalytics(period);
  const { data, isLoading, isFetching } = analytics;
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const target = new URLSearchParams({
    ...period,
    from: period.from ?? "",
    to: period.to ? shiftDay(period.to, -1) : "",
  });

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
            placeholder="Обладнання або лінія…"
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
          Виявлено {data.anomalies.length} · активних {data.analysis.active} ·
          критичних {data.analysis.critical} · недостатньо даних для{" "}
          {data.analysis.insufficient}
        </p>
        <Link className={s.link} to={"/anomalies?" + target}>
          Переглянути аналіз за цими фільтрами →
        </Link>
      </div>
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
