import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReference, useStats } from "../api/hooks";
import { formatDuration, periodToParams, toInputDate } from "../utils/format";
import s from "./Page.module.css";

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

  const { data, isLoading, isError, error } = useStats({
    ...periodToParams(from, to),
    lineId,
    equipmentId,
  });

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
              <div className={s.statValue}>{data.summary.count}</div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>Загальна тривалість</div>
              <div className={s.statValue}>
                {formatDuration(data.summary.totalSeconds)}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>Середня тривалість</div>
              <div className={s.statValue}>
                {formatDuration(data.summary.avgSeconds)}
              </div>
            </div>
            <div className={s.stat}>
              <div className={s.statLabel}>Зараз активних</div>
              <div className={s.statValue}>{data.activeNow}</div>
            </div>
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
        </>
      )}
    </div>
  );
}
