import { useState } from "react";
import { useCatalog, useCatalogMutations } from "../api/hooks";
import s from "./Page.module.css";

function CatalogSection({ title, type, items, lines }) {
  const { create, update, remove } = useCatalogMutations(type);
  const [name, setName] = useState("");
  const [lineId, setLineId] = useState("");
  const isEquipment = type === "equipment";
  const error = create.error || update.error || remove.error;

  function clearErrors() {
    create.reset();
    update.reset();
    remove.reset();
  }

  function handleSubmit(e) {
    e.preventDefault();
    clearErrors();
    const body = { name };
    if (isEquipment) body.lineId = Number(lineId);
    create.mutate(body, { onSuccess: () => setName("") });
  }

  function rename(item) {
    const next = window.prompt("Нова назва:", item.name);
    if (next === null || !next.trim() || next.trim() === item.name) return;
    clearErrors();
    update.mutate({ id: item.id, name: next.trim() });
  }

  function toggleActive(item) {
    clearErrors();
    update.mutate({ id: item.id, isActive: !item.isActive });
  }

  function handleDelete(item) {
    if (
      !window.confirm(
        `Видалити «${item.name}»? Якщо запис використовується, видалення буде заблоковано.`,
      )
    )
      return;
    clearErrors();
    remove.mutate(item.id);
  }

  return (
    <div className={s.card}>
      <h2 className={s.cardTitle}>{title}</h2>

      <form className={s.form} onSubmit={handleSubmit}>
        {isEquipment && (
          <label className={s.field}>
            Лінія
            <select
              className={s.input}
              value={lineId}
              onChange={(e) => setLineId(e.target.value)}
              required
            >
              <option value="">Оберіть лінію</option>
              {lines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={s.field}>
          Назва
          <input
            className={s.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <button className={s.button} disabled={create.isPending}>
          Додати
        </button>
      </form>

      {error && <p className={s.error}>{error.message}</p>}

      <div className={s.tableWrap} style={{ marginTop: 12 }}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Назва</th>
              {isEquipment && <th>Лінія</th>}
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                {isEquipment && <td>{item.lineName}</td>}
                <td>
                  <span
                    className={`${s.badge} ${item.isActive ? s.badgeDone : s.badgeOff}`}
                  >
                    {item.isActive ? "Активний" : "Деактивований"}
                  </span>
                </td>
                <td>
                  <div className={s.actions}>
                    <button
                      className={s.buttonSmallNeutral}
                      onClick={() => rename(item)}
                    >
                      Перейменувати
                    </button>
                    <button
                      className={s.buttonSmallNeutral}
                      onClick={() => toggleActive(item)}
                    >
                      {item.isActive ? "Деактивувати" : "Активувати"}
                    </button>
                    <button
                      className={s.buttonSmall}
                      onClick={() => handleDelete(item)}
                    >
                      Видалити
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Catalog() {
  const { data, isLoading, isError, error } = useCatalog();

  if (isLoading) return <p>Завантаження…</p>;
  if (isError) return <p className={s.error}>{error.message}</p>;

  return (
    <div>
      <h1 className={s.title}>Довідники</h1>
      <CatalogSection title="Виробничі лінії" type="lines" items={data.lines} />
      <CatalogSection
        title="Обладнання"
        type="equipment"
        items={data.equipment}
        lines={data.lines.filter((l) => l.isActive)}
      />
      <CatalogSection
        title="Причини простоїв"
        type="reasons"
        items={data.reasons}
      />
    </div>
  );
}
