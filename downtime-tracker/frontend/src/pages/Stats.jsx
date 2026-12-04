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
import { useDowntimes, useReference, useStats } from "../api/hooks";
import { formatDuration, periodToParams, toInputDate } from "../utils/format";
import s from "./Page.module.css";
import Insights from "./Insights";

function computeMtbfSeconds(from, to, totalSeconds, count) {
  if (!count || count <= 0 || !from || !to) return null;
  const startMs = new Date(`${from}T00:00:00`).getTime();
  const end = new Date(`${to}T00:00:00`);
  end.setDate(end.getDate() + 1);
  const periodSeconds = Math.max(0, (end.getTime() - startMs) / 1000);
  const operatingSeconds = Math.max(0, periodSeconds - (totalSeconds ?? 0));
  return operatingSeconds / count;
}

function buildTrendFromDowntimes(downtimesData) {
  const list = Array.isArray(downtimesData)
    ? downtimesData
    : (downtimesData?.items ??
      downtimesData?.data ??
      downtimesData?.rows ??
      downtimesData?.downtimes ??
      []);
  if (!list.length) return [];

  const map = new Map();
  for (const d of list) {
    const rawDate = d.endedAt ?? d.endTime ?? d.startedAt ?? d.startTime;
    if (!rawDate) continue;
    const dayKey = toInputDate(new Date(rawDate));
    const prev = map.get(dayKey) ?? {
      label: dayKey,
      count: 0,
      totalSeconds: 0,
    };
    const sec = Number(d.durationSeconds ?? 0);
    prev.count += 1;
    prev.totalSeconds += Number.isFinite(sec) ? sec : 0;
    map.set(dayKey, prev);
  }

  return [...map.values()]
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((row) => ({
      ...row,
      minutes: Math.round(row.totalSeconds / 60),
    }));
}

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
  const { data: reference } = useReference();
  const today = new Date();
  const monthAgo = new Date();
  monthAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(toInputDate(monthAgo));
  const [to, setTo] = useState(toInputDate(today));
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

  const { data, isLoading, isError, error } = useStats(filterParams);
  const { data: downtimesData } = useDowntimes({
    ...filterParams,
    limit: 500,
  });

  const trendRows = useMemo(() => {
    const rawTrend = data?.trend ?? data?.timeseries;
    if (Array.isArray(rawTrend) && rawTrend.length > 0) {
      return rawTrend.map((item, idx) => ({
        label: item.date ?? item.day ?? item.label ?? `#${idx + 1}`,
        count: item.count ?? 0,
        totalSeconds: item.totalSeconds ?? 0,
        minutes: Math.round((item.totalSeconds ?? 0) / 60),
      }));
    }
    return buildTrendFromDowntimes(downtimesData);
  }, [data, downtimesData]);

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

  const summary = data?.summary ?? { count: 0, totalSeconds: 0, avgSeconds: 0 };
  const mttrSeconds =
    data?.mttrSeconds ??
    summary.avgSeconds ??
    (summary.count > 0 ? summary.totalSeconds / summary.count : null);
  const mtbfSeconds =
    data?.mtbfSeconds ??
    computeMtbfSeconds(from, to, summary.totalSeconds, summary.count);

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
      {isError && <p className={s.error}>{error.message}</p>}

      {data && (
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
              <div className={s.statLabel}>MTTR (сер. ремонт)</div>
              <div className={s.statValue}>
                {mttrSeconds != null ? formatDuration(mttrSeconds) : "—"}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>MTBF (між відмовами)</div>
              <div className={s.statValue}>
                {mtbfSeconds != null ? formatDuration(mtbfSeconds) : "—"}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>Зараз активних</div>
              <div className={s.statValue}>{data.activeNow}</div>
            </div>
          </div>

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

          <Insights period={periodParams} />
        </>
      )}
    </div>
  );
}
