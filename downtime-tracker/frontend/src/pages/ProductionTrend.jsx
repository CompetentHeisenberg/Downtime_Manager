import { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatDuration } from "../utils/format";
import s from "./Monitor.module.css";

function Detail({ active, payload }) {
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;
  return (
    <div className={s.tooltip}>
      {day.date.split("-").reverse().join(".")}
      <br />
      Завершено простоїв · {day.count}
      <br />
      Тривалість · {formatDuration(day.totalSeconds)}
    </div>
  );
}

export default function ProductionTrend({ trend }) {
  const [byCount, setByCount] = useState(false);
  const rows = trend.map((day) => ({ ...day, minutes: day.totalSeconds / 60 }));
  const total = rows.reduce(
    (acc, d) => acc + (byCount ? d.count : d.totalSeconds),
    0,
  );
  return (
    <section className={s.panel}>
      <div className={s.between}>
        <h2>Динаміка простоїв</h2>
        <div className={s.segments}>
          <button aria-pressed={!byCount} onClick={() => setByCount(false)}>
            Час
          </button>
          <button aria-pressed={byCount} onClick={() => setByCount(true)}>
            Кількість
          </button>
        </div>
      </div>
      <p className={s.note}>
        За датою завершення ·{" "}
        {byCount ? "усього " + total : formatDuration(total)}
      </p>
      <div className={s.chart}>
        {rows.some((d) => d.count) ? (
          <ResponsiveContainer height="100%" width="100%" minWidth={0}>
            <AreaChart
              data={rows}
              margin={{ top: 15, right: 17, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--accent)"
                    stopOpacity=".36"
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--accent)"
                    stopOpacity=".015"
                  />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 5" vertical={false} />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickMargin={9}
                minTickGap={22}
                interval="preserveStartEnd"
                tickFormatter={(date) =>
                  date.slice(5).split("-").reverse().join(".")
                }
              />
              <YAxis
                width={byCount ? 30 : 68}
                axisLine={false}
                tickLine={false}
                allowDecimals={!byCount}
                tickFormatter={(v) =>
                  byCount
                    ? v
                    : v > 0 && v < 1
                      ? Math.round(v * 60) + " с"
                      : v + " хв"
                }
              />
              <Tooltip
                content={<Detail />}
                cursor={{ stroke: "var(--accent-dim)" }}
              />
              <Area
                type="linear"
                dataKey={byCount ? "count" : "minutes"}
                stroke="var(--accent)"
                fill="url(#trendFill)"
                strokeWidth={2.3}
                isAnimationActive={false}
                activeDot={{ r: 4, stroke: "var(--panel)" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className={s.empty}>За цей період завершених простоїв немає.</p>
        )}
      </div>
    </section>
  );
}
