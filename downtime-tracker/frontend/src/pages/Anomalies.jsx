import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAnalytics, useReference } from "../api/hooks";
import {
  formatDuration,
  formatDateTime,
  periodToParams,
  toInputDate,
  shiftDay,
} from "../utils/format";
import {
  evaluate,
  levels,
  recommendation,
  selectAnomalies,
} from "../utils/anomaly";
import { downloadCsv } from "../utils/export";
import QueryError from "../components/QueryError";
import StopActions from "../components/StopActions";
import Icon from "../components/Icon";
import Duration from "../components/Duration";
import s from "./Monitor.module.css";
import p from "./Page.module.css";
import a from "./Anomalies.module.css";

const tones = {
  critical: "red",
  high: "amber",
  warning: "blue",
  normal: "green",
};
const num = (value) =>
  value.toLocaleString("uk-UA", { maximumFractionDigits: 2 });
const baseLabel = (profile) =>
  profile.baseline === "reason"
    ? "за причиною на всіх лініях"
    : "за цією машиною та причиною";
const keyFor = (profile) => profile.equipmentId + "-" + profile.reasonId;

function Comparison({ profile, seconds, severity }) {
  const rows = [
    ["Медіана", profile.medianSeconds, "gray"],
    ["Поріг", profile.limitSeconds, "amber"],
    ["Тривалість", seconds, tones[severity]],
  ];
  const max = Math.max(profile.limitSeconds, seconds);
  return (
    <div className={a.comparison}>
      {rows.map(([label, value, tone]) => (
        <div key={label} data-tone={tone}>
          <span>{label}</span>
          <div className={a.track}>
            <div style={{ width: (100 * value) / max + "%" }} />
          </div>
          <strong>{formatDuration(value)}</strong>
        </div>
      ))}
    </div>
  );
}

function Simulator({
  profiles,
  analysis,
  selected,
  setSelected,
  value,
  setValue,
}) {
  const profile = profiles.find((x) => keyFor(x) === selected) ?? profiles[0];
  const seconds = value === "" ? NaN : Number(value) * 60;
  const level = evaluate(profile, seconds);
  return (
    <section className={s.panel}>
      <div className={s.between}>
        <h2>Симулятор простою</h2>
        <span className={s.note}>Без запису в базу даних</span>
      </div>
      {!profile ? (
        <p className={s.empty}>
          Для моделювання потрібна історія простоїв за вибраними фільтрами.
        </p>
      ) : (
        <div className={a.split}>
          <div className={a.stack}>
            <label>
              Обладнання та причина з історії
              <select
                className={s.control}
                value={keyFor(profile)}
                onChange={(e) => setSelected(e.target.value)}
              >
                {profiles.map((item) => (
                  <option key={keyFor(item)} value={keyFor(item)}>
                    {item.equipmentName} · {item.lineName} · {item.reasonName} (
                    {item.sampleSize})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Умовна тривалість, хв
              <input
                className={s.control}
                type="number"
                min="0"
                step="any"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <input
              aria-label="Змінити тривалість"
              type="range"
              min="0"
              step="0.1"
              max={Math.max(
                180,
                Math.ceil(((profile.limitSeconds ?? 0) / 60) * 3),
              )}
              value={Math.max(0, Number(value))}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          {!profile.limitSeconds ? (
            <p className={s.note}>
              Недостатньо даних. Потрібно від {analysis.minSamples} завершених
              простоїв з додатною медіаною. Зараз у вибірці {profile.sampleSize}
              .
            </p>
          ) : !level ? (
            <p role="alert" className={p.error}>
              Вкажіть невід’ємну тривалість у хвилинах.
            </p>
          ) : (
            <div className={a.stack}>
              <div role="status" className={s.tools}>
                <span className={a.level} data-tone={tones[level]}>
                  {levels[level]}
                </span>
                <span>
                  {level === "normal" ? "До порога " : "Понад поріг "}
                  {formatDuration(Math.abs(seconds - profile.limitSeconds))}
                </span>
              </div>
              <Comparison
                profile={profile}
                seconds={seconds}
                severity={level}
              />
              <p className={s.note}>
                Вибірка {profile.sampleSize} {baseLabel(profile)}. Критичний
                рівень від {formatDuration(profile.criticalSeconds)}.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Case({ item, analysis }) {
  return (
    <article className={s.panel} data-tone={tones[item.severity]}>
      <div className={s.between}>
        <div className={s.tools}>
          <span className={a.level}>{levels[item.severity]}</span>
          <span
            className={s.status}
            data-tone={item.isActive ? "amber" : "gray"}
          >
            <i />
            {item.isActive ? "Триває" : "Завершено"}
          </span>
          <span className={s.note}>
            {formatDateTime(item.startedAt)}
            {!item.isActive && " — " + formatDateTime(item.endedAt)}
          </span>
        </div>
        <Link className={s.forward} to={"/equipment/" + item.equipmentId}>
          До обладнання <Icon name="arrow" size={16} />
        </Link>
      </div>
      <div className={a.split}>
        <div>
          <h2>
            {item.equipmentName} · {item.lineName}
          </h2>
          <p className={a.reason}>{item.reasonName}</p>
          <div className={a.amount}>
            <strong>
              <Duration downtime={item} />
            </strong>
            <span>{num(item.ratio)}× медіани</span>
          </div>
          <p className={s.note}>
            Понад поріг на {formatDuration(item.excessSeconds)} · таких випадків
            за період {item.occurrences}
          </p>
        </div>
        <div className={a.stack}>
          <Comparison
            profile={item}
            seconds={item.durationSeconds}
            severity={item.severity}
          />
          <p className={s.note}>
            Вибірка {item.sampleSize} {baseLabel(item)}
          </p>
        </div>
      </div>
      <p className={a.advice}>
        <Icon name="wave" size={18} />
        {recommendation(item)}
      </p>
      <div className={s.between}>
        <details className={a.math}>
          <summary>Чому система спрацювала</summary>
          <p>
            Середні 50 % тривалостей лежать між {formatDuration(item.q1)} (Q1) і{" "}
            {formatDuration(item.q3)} (Q3). Розмах становить{" "}
            {formatDuration(item.q3 - item.q1)}.
          </p>
          <p>
            Тривалість перевищує Q3 + {num(analysis.iqrK)} × (Q3 − Q1) ={" "}
            {formatDuration(item.thresholdSeconds)} і досягає щонайменше{" "}
            {num(analysis.minRatio)} × медіани ={" "}
            {formatDuration(item.ratioFloorSeconds)}.
          </p>
          <p>
            Високий рівень від {formatDuration(item.highSeconds)}, критичний від{" "}
            {formatDuration(item.criticalSeconds)}.
          </p>
        </details>
        {item.isActive && <StopActions stop={item} />}
      </div>
    </article>
  );
}

function Watch({ watch }) {
  if (!watch.length) return null;
  return (
    <section className={s.panel}>
      <h2>Активні простої в межах порога</h2>
      <p className={s.note}>
        Якщо простій триватиме, система повторить оцінку під час наступного
        оновлення.
      </p>
      {watch.map((d) => (
        <Link
          className={a.watch}
          key={d.id}
          to={"/equipment/" + d.equipmentId}
          data-tone={
            d.remainingSeconds < d.limitSeconds * 0.2 ? "amber" : "blue"
          }
        >
          <div>
            <strong>
              {d.equipmentName} · {d.lineName}
            </strong>
            <span className={s.note}>{d.reasonName}</span>
          </div>
          <div>
            <div className={a.track}>
              <div
                style={{
                  width: (100 * d.durationSeconds) / d.limitSeconds + "%",
                }}
              />
            </div>
            <span className={s.note}>
              До порога {formatDuration(d.remainingSeconds)} · поріг{" "}
              {formatDuration(d.limitSeconds)}
            </span>
          </div>
          <Icon name="right" size={16} />
        </Link>
      ))}
    </section>
  );
}

function Summary({ analysis, total }) {
  return (
    <section className={s.panel}>
      <div className={a.numbers}>
        {[
          ["Виявлено аномалій", total, "amber"],
          ["Активні", analysis.active, "blue"],
          ["Критичні", analysis.critical, "red"],
          ["Час понад поріг", formatDuration(analysis.excessSeconds), "gray"],
        ].map(([label, count, tone]) => (
          <div key={label} data-tone={tone}>
            <span>{label}</span>
            <strong>{count}</strong>
          </div>
        ))}
      </div>
      <div className={s.between}>
        <span className={s.note}>
          Перевірено {analysis.checked} · без достатньої історії{" "}
          {analysis.insufficient} · оновлення кожні 30 с
        </span>
        <details className={a.math}>
          <summary>Як визначаються аномалії</summary>
          <p>
            Для кожної машини й причини беремо щонайменше {analysis.minSamples}{" "}
            завершених простоїв за всю історію. Якщо їх менше, використовуємо
            всі машини з тією самою причиною. Потрібна додатна медіана. Архівні
            записи не враховуються.
          </p>
          <p>
            Звіт показує простої, завершені у вибрані дати, та відкриті простої,
            що перетинають період. Відкриті оцінюються за поточною тривалістю.
            Завершені входять і до історичної вибірки.
          </p>
          <p>
            Попередження виникає, коли тривалість перевищує Q3 +{" "}
            {num(analysis.iqrK)} × (Q3 − Q1) і становить щонайменше{" "}
            {num(analysis.minRatio)} медіани. Q1 і Q3 — 25-й та 75-й перцентилі.
            Більша з двох меж визначає поріг. Високий рівень починається від 1,5
            порога, критичний — від 2.
          </p>
          <p>
            Час понад поріг — сума перевищень для виявлених випадків. Показники
            округлено для відображення. Чутливість змінює лише цей звіт і
            симулятор.
          </p>
        </details>
      </div>
    </section>
  );
}

function exportCases(rows, sensitivity) {
  downloadCsv(
    "anomalies.csv",
    [
      "Лінія",
      "Обладнання",
      "Причина",
      "Початок",
      "Завершено",
      "Рівень",
      "Тривалість, с",
      "Медіана, с",
      "Поріг, с",
      "Перевищення, с",
      "Вибірка",
      "Випадків за період",
      "Чутливість",
    ],
    rows.map((r) => [
      r.lineName,
      r.equipmentName,
      r.reasonName,
      formatDateTime(r.startedAt),
      r.isActive ? "Триває" : formatDateTime(r.endedAt),
      levels[r.severity],
      Math.round(r.durationSeconds),
      Math.round(r.medianSeconds),
      Math.round(r.limitSeconds),
      Math.round(r.excessSeconds),
      r.sampleSize,
      r.occurrences,
      sensitivity,
    ]),
  );
}

const defaults = { severity: "", status: "", sort: "priority", search: "" };
function Cases({ data, sensitivity }) {
  const [filters, setFilters] = useState(defaults);
  const [limit, setLimit] = useState(10);
  const bind = (key) => ({
    value: filters[key],
    onChange: (e) => {
      setFilters({ ...filters, [key]: e.target.value });
      setLimit(10);
    },
  });
  const rows = selectAnomalies(data.anomalies, filters);

  if (!data.anomalies.length)
    return (
      <section className={s.panel}>
        <h2>
          {data.analysis.checked
            ? "Аномалій серед перевірених простоїв не виявлено"
            : data.analysis.insufficient
              ? "Для оцінки бракує історії"
              : "Простоїв за цей період немає"}
        </h2>
        <p className={s.note}>
          {data.analysis.insufficient
            ? "Потрібно щонайменше п’ять завершених простоїв з однією причиною та додатна медіана."
            : "Змініть період або перевірте умовну тривалість у симуляторі."}
        </p>
      </section>
    );

  return (
    <>
      <div className={s.between}>
        <h2>
          Виявлені випадки <span className={s.count}>{rows.length}</span>
        </h2>
        <button
          className={s.control + " " + s.tools}
          disabled={!rows.length}
          onClick={() => exportCases(rows, sensitivity)}
        >
          <Icon name="download" size={15} />
          Експорт CSV
        </button>
      </div>
      <div className={s.tools}>
        <input
          className={s.control}
          type="search"
          aria-label="Пошук аномалій"
          placeholder="Пошук випадків…"
          {...bind("search")}
        />
        <select
          className={s.control}
          aria-label="Стан простою"
          {...bind("status")}
        >
          <option value="">Усі стани</option>
          <option value="active">Тривають</option>
          <option value="finished">Завершені</option>
        </select>
        <select
          className={s.control}
          aria-label="Рівень аномалії"
          {...bind("severity")}
        >
          <option value="">Усі рівні</option>
          {["critical", "high", "warning"].map((key) => (
            <option key={key} value={key}>
              {levels[key]}
            </option>
          ))}
        </select>
        <select className={s.control} aria-label="Сортування" {...bind("sort")}>
          <option value="priority">За пріоритетом</option>
          <option value="excess">За часом понад поріг</option>
          <option value="latest">Спочатку нові</option>
        </select>
      </div>
      {!rows.length && (
        <p className={s.empty}>
          Випадків за цими умовами немає.{" "}
          <button className={p.link} onClick={() => setFilters(defaults)}>
            Скинути умови
          </button>
        </p>
      )}
      {rows.slice(0, limit).map((item) => (
        <Case key={item.id} item={item} analysis={data.analysis} />
      ))}
      {limit < rows.length && (
        <button
          className={p.buttonSecondary}
          onClick={() => setLimit(limit + 10)}
        >
          Показати ще
        </button>
      )}
    </>
  );
}

export default function Anomalies() {
  const [params, setParams] = useSearchParams();
  const [simulating, setSimulating] = useState(false);
  const [selected, setSelected] = useState("");
  const [value, setValue] = useState("60");
  const ref = useReference();
  const today = toInputDate(new Date());
  const from = params.get("from") ?? shiftDay(today, -89);
  const to = params.get("to") ?? today;
  const lineId = params.get("lineId") ?? "";
  const equipmentId = params.get("equipmentId") ?? "";
  const reasonId = params.get("reasonId") ?? "";
  const sensitivity = params.get("sensitivity") || "standard";
  const invalid = Boolean(from && to && from > to);
  const query = useAnalytics(
    { ...periodToParams(from, to), lineId, equipmentId, reasonId, sensitivity },
    { enabled: !invalid },
  );
  const data = query.data;
  const update = (name, value) => {
    const next = new URLSearchParams(params);
    next.set(name, value);
    if (name === "lineId") next.delete("equipmentId");
    setParams(next, { replace: true });
  };
  const clearDates = () => {
    const next = new URLSearchParams(params);
    next.set("from", "");
    next.set("to", "");
    setParams(next, { replace: true });
  };
  const bind = (name, value) => ({
    className: s.control,
    value,
    onChange: (e) => update(name, e.target.value),
  });
  const options = (items, id) => (
    <>
      {id && !items.some((item) => String(item.id) === id) && (
        <option value={id}>Неактивний запис №{id}</option>
      )}
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
          {item.lineId && !lineId
            ? " · " + ref.data.lines.find((l) => l.id === item.lineId)?.name
            : ""}
        </option>
      ))}
    </>
  );
  if (ref.isError) return <QueryError query={ref} />;
  if (!ref.data) return <p>Завантаження довідників…</p>;
  return (
    <div className={s.page}>
      <header className={s.between}>
        <h1>Аномально довгі простої</h1>
        <button
          className={p.button + " " + s.tools}
          aria-expanded={simulating}
          onClick={() => setSimulating(!simulating)}
        >
          <Icon name="sliders" size={17} />
          {simulating ? "Закрити симулятор" : "Перевірити сценарій"}
        </button>
      </header>
      <div className={a.filters}>
        <label>
          Від
          <input type="date" {...bind("from", from)} />
        </label>
        <label>
          До
          <input type="date" {...bind("to", to)} />
        </label>
        <label>
          Лінія
          <select {...bind("lineId", lineId)}>
            <option value="">Усі лінії</option>
            {options(ref.data.lines, lineId)}
          </select>
        </label>
        <label>
          Обладнання
          <select {...bind("equipmentId", equipmentId)}>
            <option value="">Усе</option>
            {options(
              ref.data.equipment.filter(
                (e) => !lineId || String(e.lineId) === lineId,
              ),
              equipmentId,
            )}
          </select>
        </label>
        <label>
          Причина
          <select {...bind("reasonId", reasonId)}>
            <option value="">Усі причини</option>
            {options(ref.data.reasons, reasonId)}
          </select>
        </label>
        <label>
          Чутливість
          <select {...bind("sensitivity", sensitivity)}>
            <option value="sensitive">Висока</option>
            <option value="standard">Стандартна</option>
            <option value="strict">Низька</option>
          </select>
        </label>
        <div className={a.reset}>
          <button
            className={p.link}
            disabled={!from && !to}
            onClick={clearDates}
          >
            Уся історія
          </button>
          <button
            className={p.link}
            onClick={() => setParams({}, { replace: true })}
          >
            Скинути
          </button>
        </div>
      </div>
      {invalid && (
        <p className={p.error} role="alert">
          Початок періоду має бути раніше за кінець.
        </p>
      )}
      <QueryError query={query} />
      {query.isLoading && <p>Обчислення порогів…</p>}
      {data && !invalid && (
        <>
          <Summary analysis={data.analysis} total={data.anomalies.length} />
          {simulating && (
            <Simulator
              profiles={data.baselines}
              analysis={data.analysis}
              selected={selected}
              setSelected={setSelected}
              value={value}
              setValue={setValue}
            />
          )}
          <Watch watch={data.watch} />
          <Cases data={data} sensitivity={sensitivity} />
        </>
      )}
    </div>
  );
}
