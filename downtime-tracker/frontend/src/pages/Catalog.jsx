import { useState } from "react";
import { useCatalog, useCatalogMutations } from "../api/hooks";
import ActionDialog from "../components/ActionDialog";
import QueryError from "../components/QueryError";
import s from "./Page.module.css";

function CatalogSection({ title, type, items, lines }) {
  const { create, update, remove } = useCatalogMutations(type);
  const [dialog, setDialog] = useState(null);
  const [draft, setDraft] = useState({});
  const isEquipment = type === "equipment";
  const isReason = type === "reasons";
  const deleting = dialog === "delete";
  const editing = dialog === "edit";
  const mutation = deleting ? remove : editing ? update : create;
  const set = (field, value) => setDraft((d) => ({ ...d, [field]: value }));

  function open(mode, item = {}) {
    create.reset();
    update.reset();
    remove.reset();
    setDraft({
      name: "",
      lineId: "",
      workFrom: "00:00",
      workTo: "00:00",
      isFailure: false,
      ...item,
    });
    setDialog(mode);
  }

  function save() {
    const body = { name: draft.name.trim() };
    if (editing) body.id = draft.id;
    if (isEquipment) {
      if (!editing) body.lineId = Number(draft.lineId);
      body.workFrom = draft.workFrom;
      body.workTo = draft.workTo;
    }
    if (isReason) body.isFailure = draft.isFailure;
    mutation.mutate(deleting ? draft.id : body, {
      onSuccess: () => setDialog(null),
    });
  }

  return (
    <section className={s.card}>
      <div className={s.heading}>
        <h2 className={s.cardTitle}>{title}</h2>
        <button className={s.buttonSecondary} onClick={() => open("create")}>
          Додати
        </button>
      </div>
      {isEquipment && (
        <p className={s.hint}>
          Щоденний графік за Києвом. Однаковий початок і кінець означають роботу
          24/7.
        </p>
      )}
      {isReason && (
        <p className={s.hint}>
          Позначайте лише несправності, які потребують відновлення роботи.
          Класифікація діє для всієї історії.
        </p>
      )}
      {!dialog && update.error && (
        <p className={s.error} role="alert">
          {update.error.message}
        </p>
      )}
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Назва</th>
              {isEquipment && (
                <>
                  <th>Лінія</th>
                  <th>Час роботи</th>
                </>
              )}
              {isReason && <th>Відмова обладнання</th>}
              <th>Статус</th>
              <th aria-label="Дії" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                {isEquipment && (
                  <>
                    <td>{item.lineName}</td>
                    <td>
                      {item.workFrom === item.workTo
                        ? "24/7"
                        : item.workFrom + " – " + item.workTo}
                    </td>
                  </>
                )}
                {isReason && <td>{item.isFailure ? "Так" : "Ні"}</td>}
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
                      onClick={() => open("edit", item)}
                    >
                      Редагувати
                    </button>
                    <button
                      className={s.buttonSmallNeutral}
                      disabled={update.isPending}
                      onClick={() =>
                        update.mutate({ id: item.id, isActive: !item.isActive })
                      }
                    >
                      {item.isActive ? "Деактивувати" : "Активувати"}
                    </button>
                    <button
                      className={s.buttonSmall}
                      onClick={() => open("delete", item)}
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
      {dialog && (
        <ActionDialog
          title={deleting ? "Видалити запис?" : title}
          submitLabel={deleting ? "Видалити" : editing ? "Зберегти" : "Додати"}
          danger={deleting}
          mutation={mutation}
          onClose={() => setDialog(null)}
          onSubmit={save}
        >
          {deleting ? (
            <p className={s.dialogText}>
              «{draft.name}». Запис, який використовується, можна лише
              деактивувати.
            </p>
          ) : (
            <div className={s.stack}>
              <label className={s.field}>
                Назва
                <input
                  className={s.input}
                  required
                  maxLength={100}
                  value={draft.name}
                  onChange={(e) => set("name", e.target.value)}
                />
              </label>
              {isEquipment && (
                <>
                  {!editing && (
                    <label className={s.field}>
                      Лінія
                      <select
                        className={s.input}
                        required
                        value={draft.lineId}
                        onChange={(e) => set("lineId", e.target.value)}
                      >
                        <option value="">Оберіть лінію</option>
                        {lines.map((line) => (
                          <option key={line.id} value={line.id}>
                            {line.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className={s.form}>
                    <label className={s.field}>
                      Початок роботи
                      <input
                        type="time"
                        className={s.input}
                        required
                        value={draft.workFrom}
                        onChange={(e) => set("workFrom", e.target.value)}
                      />
                    </label>
                    <label className={s.field}>
                      Кінець роботи
                      <input
                        type="time"
                        className={s.input}
                        required
                        value={draft.workTo}
                        onChange={(e) => set("workTo", e.target.value)}
                      />
                    </label>
                  </div>
                  <p className={s.hint}>
                    Графік за Києвом застосовується до всіх періодів. Для 24/7
                    вкажіть однаковий час.
                  </p>
                </>
              )}
              {isReason && (
                <label className={s.inline}>
                  <input
                    type="checkbox"
                    checked={draft.isFailure}
                    onChange={(e) => set("isFailure", e.target.checked)}
                  />
                  Відмова обладнання (враховувати в MTBF та MTTR)
                </label>
              )}
            </div>
          )}
        </ActionDialog>
      )}
    </section>
  );
}

export default function Catalog() {
  const catalog = useCatalog();
  if (catalog.isLoading) return <p>Завантаження…</p>;
  if (catalog.isError) return <QueryError query={catalog} />;
  const { lines, equipment, reasons } = catalog.data;
  return (
    <div>
      <h1 className={s.title}>Довідники</h1>
      <CatalogSection title="Виробничі лінії" type="lines" items={lines} />
      <CatalogSection
        title="Обладнання"
        type="equipment"
        items={equipment}
        lines={lines.filter((l) => l.isActive)}
      />
      <CatalogSection title="Причини простоїв" type="reasons" items={reasons} />
    </div>
  );
}
