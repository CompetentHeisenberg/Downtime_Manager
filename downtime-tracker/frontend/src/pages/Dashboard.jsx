import { lazy, Suspense, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useDashboard, useReference, useCreateDowntime } from "../api/hooks";
import { useAuth } from "../auth/useAuth";
import { formatDuration, formatDateTime, shiftDay } from "../utils/format";
import Duration from "../components/Duration";
import QueryError from "../components/QueryError";
import StopActions from "../components/StopActions";
import Icon from "../components/Icon";
import EquipmentDowntimeDetails from "../components/EquipmentDowntimeDetails";
import s from "./Monitor.module.css";
import p from "./Page.module.css";

const ProductionTrend = lazy(() => import("./ProductionTrend"));
const stateLabels = {
  running: "Працює",
  stopped: "Простоює",
  repair: "На ремонті",
  off: "Поза зміною",
  disabled: "Неактивне",
};
const states = {
  running: "green",
  stopped: "red",
  repair: "amber",
  off: "gray",
  disabled: "gray",
};
const eventLabels = {
  start: "Початок простою",
  request: "Створено заявку",
  accept: "Ремонт розпочато",
  end: "Простій завершено",
  close: "Заявку закрито",
};
const eventColors = {
  start: "red",
  end: "green",
  accept: "blue",
  request: "amber",
  close: "green",
};
const time = new Intl.DateTimeFormat("uk-UA", {
  timeZone: "Europe/Kyiv",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const machinePath = (id, days) => "/equipment/" + id + "?days=" + days;

function Metric({ icon, label, value, caption, tone, select, pressed }) {
  const Tag = select ? "button" : "div";
  return (
    <Tag
      className={s.metric}
      data-tone={tone}
      onClick={select}
      aria-pressed={pressed}
    >
      <span className={s.metricLabel}>
        <span>{label}</span>
        <span className={s.icon}>
          <Icon name={icon} />
        </span>
      </span>
      <strong>{value}</strong>
      <span className={s.caption}>{caption}</span>
    </Tag>
  );
}

function Availability({ summary, days }) {
  const { availability } = summary;
  return (
    <Metric
      icon="gauge"
      label="Доступність"
      value={
        availability == null
          ? "—"
          : availability.toLocaleString("uk-UA", { maximumFractionDigits: 2 }) +
            " %"
      }
      tone="blue"
      caption={
        availability == null
          ? "Немає планових годин"
          : "За " + days + " днів · за графіком"
      }
    />
  );
}

function MachineState({ machine }) {
  return (
    <span className={s.status} data-tone={states[machine.state]}>
      <i />
      {stateLabels[machine.state]}
    </span>
  );
}

function Lines({ lines, days, filter, setFilter }) {
  const [search, setSearch] = useState("");
  const filters = {
    all: "Усе обладнання",
    running: "Працює",
    stopped: "Активні простої",
    requests: "Заявки на ремонт",
    off: "Поза зміною",
  };
  const shown = lines
    .map((line) => ({
      ...line,
      visible: line.machines.filter(
        (m) =>
          (filter === "all" ||
            m.state === filter ||
            (filter === "stopped" && m.stop) ||
            (filter === "requests" && m.stop?.requestId)) &&
          (line.name + " " + m.name)
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      ),
    }))
    .filter((line) => line.visible.length || (!search && filter === "all"));
  return (
    <section className={s.panel}>
      <div className={s.between}>
        <h2>
          Виробничі лінії <span className={s.count}>{lines.length}</span>
        </h2>
        <div className={s.tools}>
          <input
            className={s.control}
            type="search"
            aria-label="Пошук обладнання"
            placeholder="Знайти обладнання…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Стан обладнання"
            className={s.control}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {Object.entries(filters).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {!shown.length && (
        <p className={s.empty}>
          {!lines.length
            ? "Немає активних виробничих ліній."
            : "Немає обладнання за цими умовами."}{" "}
          {lines.length > 0 && (
            <button
              className={p.link}
              onClick={() => {
                setFilter("all");
                setSearch("");
              }}
            >
              Скинути фільтри
            </button>
          )}
        </p>
      )}
      <div className={s.rows}>
        {shown.map((line) => {
          const running = line.machines.filter(
            (m) => m.state === "running",
          ).length;
          const stops = line.machines.filter((m) => m.stop).length;
          return (
            <div key={line.id} className={s.line}>
              <div className={s.lineInfo}>
                <h3>{line.name}</h3>
                <span data-tone={stops ? "red" : running ? "green" : "gray"}>
                  {line.machines.length
                    ? "Працює " + running + " з " + line.machines.length
                    : "Без обладнання"}
                </span>
              </div>
              <div className={s.machines}>
                {line.visible.map((m) => (
                  <Link
                    key={m.id}
                    className={s.machine}
                    to={machinePath(m.id, days)}
                    data-tone={states[m.state]}
                  >
                    <div>
                      <strong>{m.name}</strong>
                      <div className={s.tools}>
                        <MachineState machine={m} />
                        {m.stop && (
                          <span className={s.timer}>
                            <Duration downtime={m.stop} />
                          </span>
                        )}
                      </div>
                      {m.stop && (
                        <span className={s.note}>
                          {m.stop.reasonName}
                          {m.stop.requestId ? " · №" + m.stop.requestId : ""}
                          {m.severity ? " · Аномалія" : ""}
                        </span>
                      )}
                    </div>
                    <Icon name="right" size={16} />
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Signals({ data, days, equipmentId }) {
  const { summary, anomalySummary, topAnomaly } = data;
  const href =
    "/anomalies?from=" +
    data.trend[0].date +
    "&to=" +
    data.trend.at(-1).date +
    (equipmentId ? "&equipmentId=" + equipmentId : "");
  return (
    <div className={s.signals}>
      <section
        className={s.signal}
        data-tone={summary.critical.length ? "red" : "green"}
      >
        <span className={s.icon}>
          <Icon name={summary.critical.length ? "alert" : "check"} />
        </span>
        <div>
          <h3>Критичні несправності · {summary.critical.length}</h3>
          {summary.critical.length === 0 ? (
            <span className={s.note}>Немає активних критичних відмов</span>
          ) : (
            summary.critical.map((stop) => (
              <Link
                key={stop.id}
                className={s.issue}
                to={machinePath(stop.equipmentId, days)}
              >
                {stop.equipmentName} · {stop.reasonName} ·{" "}
                <Duration downtime={stop} />{" "}
                {stop.statistical ? " · Критична аномалія" : ""}
              </Link>
            ))
          )}
        </div>
      </section>
      <Link className={s.signal} data-tone="amber" to={href}>
        <span className={s.icon}>
          <Icon name="wave" />
        </span>
        <div>
          <h3>Аномально довгі простої · {anomalySummary.total}</h3>
          <span className={s.note}>
            {topAnomaly
              ? topAnomaly.equipmentName +
                " · " +
                topAnomaly.ratio.toLocaleString("uk-UA") +
                "× медіани · " +
                (anomalySummary.active
                  ? "активних " + anomalySummary.active
                  : "за " + days + " днів")
              : anomalySummary.checked
                ? "Перевірено " + anomalySummary.checked + " простоїв"
                : anomalySummary.insufficient
                  ? "Недостатньо історії"
                  : "За період немає простоїв"}
          </span>
        </div>
        <Icon name="arrow" />
      </Link>
    </div>
  );
}

function EventList({ events, days }) {
  return (
    <section className={s.panel}>
      <h2>Останні події</h2>
      {!events.length && <p className={s.empty}>Подій ще немає.</p>}
      <div className={s.events}>
        {events.map((e) => (
          <Link
            className={s.event}
            key={e.kind + e.id}
            to={machinePath(e.equipmentId, days)}
            title={formatDateTime(e.at) + " · " + e.reasonName}
            data-tone={eventColors[e.kind]}
          >
            <i />
            <span>
              <strong>{eventLabels[e.kind]}</strong>
              <small>
                {e.equipmentName}
                {e.kind === "start" ? " · " + e.reasonName : ""}
              </small>
            </span>
            <time dateTime={e.at}>
              {formatDateTime(e.at).replace(/\.\d{2},? /, " · ")}
            </time>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Register({ machine }) {
  const [reason, setReason] = useState("");
  const reference = useReference();
  const create = useCreateDowntime();
  if (reference.isError) return <QueryError query={reference} />;
  if (!reference.data) return <span>Завантаження причин…</span>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate({ equipmentId: machine.id, reasonId: Number(reason) });
      }}
      className={s.tools}
    >
      <select
        aria-label="Причина зупинки"
        className={s.control}
        value={reason}
        required
        onChange={(e) => setReason(e.target.value)}
      >
        <option value="">Оберіть причину</option>
        {reference.data.reasons.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <button
        className={p.button}
        disabled={!reason || create.isPending || create.isSuccess}
      >
        Зареєструвати простій
      </button>
      {create.isError && (
        <span role="alert" className={p.error}>
          {create.error.message}
        </span>
      )}
    </form>
  );
}

function MachineDetail({ line, summary, days, trend }) {
  const { user } = useAuth();
  const machine = line.machines[0];
  const { stop } = machine;
  const canRegister =
    machine.enabled &&
    (user.role === "admin" ||
      (user.role === "line_manager" && user.lineId === line.id));
  return (
    <>
      <section className={s.panel}>
        <div className={s.between}>
          <div>
            <MachineState machine={machine} />
            <p className={s.note}>
              {line.name} · Графік роботи{" "}
              {machine.workFrom === machine.workTo
                ? "цілодобовий"
                : machine.workFrom + " – " + machine.workTo}
            </p>
          </div>
          {stop ? (
            <StopActions key={stop.id} stop={stop} />
          ) : (
            canRegister && <Register machine={machine} />
          )}
        </div>
        {stop && (
          <div className={s.stop}>
            <strong>
              {stop.reasonName} · <Duration downtime={stop} />
            </strong>
            <span>Початок · {formatDateTime(stop.startedAt)}</span>
            {stop.requestId && (
              <span>
                Заявка №{stop.requestId} від {formatDateTime(stop.requestedAt)}{" "}
                ·{" "}
                {stop.assignee
                  ? stop.assignee +
                    " у роботі з " +
                    formatDateTime(stop.acceptedAt)
                  : "Очікує виконавця"}
              </span>
            )}
          </div>
        )}
      </section>
      <div className={s.metrics}>
        <Availability days={days} summary={summary} />
        <Metric
          label="Робочий час"
          tone="green"
          icon="play"
          caption="За графіком без простоїв"
          value={formatDuration(summary.operatingSeconds)}
        />
        <Metric
          label="Завершено простоїв"
          tone="red"
          icon="pause"
          caption={"За " + days + " днів"}
          value={trend.reduce((sum, x) => sum + x.count, 0)}
        />
        <Metric
          label="Тривалість"
          tone="amber"
          icon="clock"
          caption="Завершені простої"
          value={formatDuration(
            trend.reduce((sum, x) => sum + x.totalSeconds, 0),
          )}
        />
      </div>
    </>
  );
}

export default function Dashboard() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const days = ["7", "30", "90"].includes(params.get("days"))
    ? params.get("days")
    : "90";
  const [filter, setFilter] = useState("all");
  const query = useDashboard({ days, equipmentId: id });
  const data = query.data;
  if (!data)
    return (
      <>
        {id && (
          <Link to="/" className={p.link}>
            ← Огляд виробництва
          </Link>
        )}
        {query.isError ? (
          <QueryError query={query} />
        ) : (
          <p>Завантаження огляду…</p>
        )}
      </>
    );
  const { lines, summary, events, trend } = data;
  const select = (key) => ({
    select: () => setFilter(filter === key ? "all" : key),
    pressed: filter === key,
  });
  return (
    <div className={s.page}>
      {id && (
        <Link to={"/?days=" + days} className={s.back}>
          ← Огляд виробництва
        </Link>
      )}
      <header className={s.between}>
        <h1>{id ? lines[0].machines[0].name : "Огляд виробництва"}</h1>
        <div className={s.tools}>
          <span className={s.fresh} data-tone={query.isError ? "red" : "green"}>
            <i />
            {query.isError ? "Дані застаріли" : "Оновлено"}{" "}
            {time.format(new Date(data.asOf))}
          </span>
          <button
            className={s.refresh}
            title="Оновити дані"
            aria-label="Оновити дані"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
          >
            <Icon name="refresh" size={16} />
          </button>
          <select
            className={s.control}
            aria-label="Період огляду"
            value={days}
            onChange={(e) =>
              setParams({ days: e.target.value }, { replace: true })
            }
          >
            {[7, 30, 90].map((d) => (
              <option key={d} value={d}>
                Останні {d} днів
              </option>
            ))}
          </select>
        </div>
      </header>
      <QueryError query={query} />
      {id ? (
        <MachineDetail
          key={id}
          line={lines[0]}
          summary={summary}
          days={days}
          trend={trend}
        />
      ) : (
        <>
          <div className={s.metrics}>
            <Metric
              label="Працює"
              tone="green"
              icon="play"
              value={summary.running}
              caption={
                "Усього " + summary.total + " · поза зміною " + summary.off
              }
              {...select("running")}
            />
            <Metric
              label="Активні простої"
              tone="red"
              icon="pause"
              value={summary.stopped}
              caption={"Критичних відмов · " + summary.critical.length}
              {...select("stopped")}
            />
            <Metric
              label="Заявки на ремонт"
              tone="amber"
              icon="tool"
              value={summary.requests}
              caption={"У роботі · " + summary.repairing}
              {...select("requests")}
            />
            <Availability summary={summary} days={days} />
          </div>
          <Lines
            lines={lines}
            days={days}
            filter={filter}
            setFilter={setFilter}
          />
        </>
      )}
      <Signals data={data} days={days} equipmentId={id} />
      <div className={s.columns}>
        <Suspense
          fallback={<div className={s.panel}>Завантаження графіка…</div>}
        >
          <ProductionTrend trend={trend} />
        </Suspense>
        <EventList events={events} days={days} />
      </div>
      {id && (
        <section className={s.panel}>
          <h2>Історія завершених простоїв</h2>
          <EquipmentDowntimeDetails
            key={id + ":" + days}
            equipmentId={id}
            period={{ from: trend[0].date, to: shiftDay(trend.at(-1).date, 1) }}
          />
        </section>
      )}
      <details className={s.info}>
        <summary>Як розраховано показники</summary>
        <p>
          Стан оновлюється кожні 30 секунд за київським часом. Під час зміни
          обладнання без відкритого простою вважається працюючим. Відкриті
          заявки входять до кількості активних простоїв. Заявка закривається
          разом із простоєм.
        </p>
        <p>
          Доступність — частка планового часу без простоїв від початку вибраного
          періоду до моменту оновлення. Час роботи{" "}
          {formatDuration(summary.operatingSeconds)} із{" "}
          {formatDuration(summary.scheduledSeconds)} за графіком. Для
          неактивного обладнання час за графіком не враховується.
        </p>
        <p>
          Критичні несправності — активні відмови тривалістю від{" "}
          {summary.criticalSeconds / 60} хв або від двох статистичних порогів за
          стандартної чутливості. Період впливає на доступність, завершені
          простої та звіт про аномалії. Стани машин і останні події показано на
          момент оновлення.
        </p>
      </details>
    </div>
  );
}
