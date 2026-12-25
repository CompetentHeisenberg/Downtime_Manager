import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReference, useStats } from "../api/hooks";
import QueryError from "../components/QueryError";
import {
  formatDuration,
  periodToParams,
  toInputDate,
  shiftDay,
} from "../utils/format";
import s from "./Page.module.css";
import Insights from "./Insights";

function TrendChart({ trendRows }) {
  if (!trendRows || trendRows.length === 0) {
    return <p className={s.muted}>Немає даних динаміки за вибраний період.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart
        data={trendRows}
        margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" />
        <YAxis yAxisId="left" unit=" хв" />
        <YAxis yAxisId="right" orientation="right" allowDecimals={false} />
        <Tooltip
          formatter={(value, name, props) => {
            if (name === "minutes") {
              return [
                formatDuration(props.payload.totalSeconds),
                "Тривалість простоїв",
              ];
            }
            return [value, "Кількість зупинок"];
          }}
        />
        <Area
          yAxisId="left"
          type="monotone"
          dataKey="minutes"
          stroke="#2563eb"
          fill="#2563eb"
          fillOpacity={0.18}
        />
        <Area
          yAxisId="right"
          type="monotone"
          dataKey="count"
          stroke="#e0a63e"
          fill="#e0a63e"
          fillOpacity={0.12}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function DurationChart({ rows }) {
  const data = rows.map((r) => ({
    name: r.name,
    minutes: Math.round(r.totalSeconds / 60),
    totalSeconds: r.totalSeconds,
  }));
  if (data.length === 0)
    return <p className={s.muted}>Немає даних за вибраний період.</p>;
  return (
    <ResponsiveContainer
      width="100%"
      height={Math.max(160, data.length * 44 + 40)}
    >
      <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis type="number" unit=" хв" />
        <YAxis type="category" dataKey="name" width={170} />
        <Tooltip
          formatter={(v, n, p) => [
            formatDuration(p.payload.totalSeconds),
            "Тривалість",
          ]}
        />
        <Bar dataKey="minutes" fill="#2563eb" />
      </BarChart>
    </ResponsiveContainer>
  );
}

function StatsTable({ rows, firstColumn }) {
  if (rows.length === 0) return null;
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead>
          <tr>
            <th>{firstColumn}</th>
            <th>Кількість</th>
            <th>Загальна тривалість</th>
            <th>Середня</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{r.name}</td>
              <td>{r.count}</td>
              <td>{formatDuration(r.totalSeconds)}</td>
              <td>{formatDuration(r.totalSeconds / r.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Stats() {
  const referenceQuery = useReference();
  const reference = referenceQuery.data;
  const [from, setFrom] = useState(() =>
    shiftDay(toInputDate(new Date()), -30),
  );
  const [to, setTo] = useState(() => toInputDate(new Date()));
  const [lineId, setLineId] = useState("");
  const [equipmentId, setEquipmentId] = useState("");

  const periodParams = useMemo(() => periodToParams(from, to), [from, to]);

  const filterParams = useMemo(
    () => ({
      ...periodParams,
      lineId,
      equipmentId,
    }),
    [periodParams, lineId, equipmentId],
  );

  const invalidPeriod = Boolean(from && to && from > to);
  const stats = useStats(filterParams, { enabled: !invalidPeriod });
  const { data, isLoading } = stats;
  const trendRows = (data?.trend ?? []).map((item) => ({
    ...item,
    label: item.date,
    minutes: Math.round(item.totalSeconds / 60),
  }));

  if (referenceQuery.isError) return <QueryError query={referenceQuery} />;
  if (!reference) return <p>Завантаження…</p>;

  const equipmentOptions = lineId
    ? reference.equipment.filter((e) => String(e.lineId) === lineId)
    : reference.equipment;

  const eqRows = (data?.byEquipment ?? []).map((r) => ({
    key: r.equipmentId,
    name: `${r.equipmentName} (${r.lineName})`,
    count: r.count,
    totalSeconds: r.totalSeconds,
  }));
  const reasonRows = (data?.byReason ?? []).map((r) => ({
    key: r.reasonId,
    name: r.reasonName,
    count: r.count,
    totalSeconds: r.totalSeconds,
  }));

  const summary = data?.summary;
  const { mttrSeconds, mtbfSeconds } = data ?? {};

  return (
    <div>
      <h1 className={s.title}>Статистика простоїв</h1>

      <div className={`${s.card} ${s.form}`}>
        <label className={s.field}>
          Завершено від
          <input
            className={s.input}
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className={s.field}>
          Завершено до
          <input
            className={s.input}
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <label className={s.field}>
          Лінія
          <select
            className={s.input}
            value={lineId}
            onChange={(e) => {
              setLineId(e.target.value);
              setEquipmentId("");
            }}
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
            value={equipmentId}
            onChange={(e) => setEquipmentId(e.target.value)}
          >
            <option value="">Усе</option>
            {equipmentOptions.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isLoading && <p>Завантаження…</p>}
      {invalidPeriod && (
        <p role="alert" className={s.error}>
          Початок періоду має бути раніше за кінець
        </p>
      )}
      <QueryError query={stats} />

      {data && !invalidPeriod && (
        <>
          <div className={s.stats}>
            <div className={s.stat}>
              <div className={s.statLabel}>Завершених простоїв</div>
              <div className={s.statValue}>{summary.count}</div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>Загальна тривалість</div>
              <div className={s.statValue}>
                {formatDuration(summary.totalSeconds)}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>MTTR · ремонт</div>
              <div className={s.statValue}>
                {mttrSeconds != null ? formatDuration(mttrSeconds) : "—"}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>MTBF · між відмовами</div>
              <div className={s.statValue}>
                {mtbfSeconds != null ? formatDuration(mtbfSeconds) : "—"}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>Зараз активних</div>
              <div className={s.statValue}>{data.activeNow}</div>
            </div>
          </div>

          <p className={s.hint}>
            Дані за київським часом. MTTR — середній час ремонту для{" "}
            {summary.repairCount} завершених відмов. Для{" "}
            {summary.estimatedRepairs} з них час оцінено за тривалістю простою.
            MTBF — сумарний час роботи активного обладнання за графіками без
            простоїв (
            {data.operatingSeconds == null
              ? "потрібні обидві дати"
              : formatDuration(data.operatingSeconds)}
            ) за період до поточного моменту, поділений на кількість відмов під
            час роботи ({data.failureCount ?? "—"}). За відсутності відмов
            показник не визначено.
          </p>
          <div className={s.card}>
            <h2 className={s.cardTitle}>Тенденції та динаміка простоїв</h2>
            <p className={s.hint}>
              Зміна тривалості (хв) та кількості зупинок у межах вибраного
              періоду.
            </p>
            <TrendChart trendRows={trendRows} />
          </div>

          <div className={s.card}>
            <h2 className={s.cardTitle}>За обладнанням</h2>
            <DurationChart rows={eqRows} />
            <StatsTable rows={eqRows} firstColumn="Обладнання" />
          </div>

          <div className={s.card}>
            <h2 className={s.cardTitle}>За причинами</h2>
            <DurationChart rows={reasonRows} />
            <StatsTable rows={reasonRows} firstColumn="Причина" />
          </div>

          <Insights key={JSON.stringify(filterParams)} period={filterParams} />
        </>
      )}
    </div>
  );
}
