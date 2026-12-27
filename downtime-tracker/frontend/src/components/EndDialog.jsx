import { useState } from "react";
import { useEndDowntime } from "../api/hooks";
import { formatDateTime } from "../utils/format";
import ActionDialog from "./ActionDialog";
import Duration from "./Duration";
import s from "../pages/Page.module.css";

export default function EndDialog({ downtime, onClose }) {
  const [comment, setComment] = useState("");
  const [minutes, setMinutes] = useState("");
  const end = useEndDowntime();
  return (
    <ActionDialog
      title="Завершити простій"
      submitLabel="Завершити"
      mutation={end}
      onClose={onClose}
      onSubmit={() =>
        end.mutate(
          {
            id: downtime.id,
            comment: comment.trim() || undefined,
            repairSeconds: minutes
              ? Math.round(Number(minutes) * 60)
              : undefined,
          },
          { onSuccess: onClose },
        )
      }
    >
      <dl className={s.facts}>
        <dt>Обладнання</dt>
        <dd>
          {downtime.equipmentName} · {downtime.lineName}
        </dd>
        <dt>Причина</dt>
        <dd>{downtime.reasonName}</dd>
        <dt>Початок</dt>
        <dd>{formatDateTime(downtime.startedAt)}</dd>
        <dt>Триває</dt>
        <dd>
          <Duration downtime={downtime} />
        </dd>
      </dl>
      {downtime.requestId && (
        <p className={s.hint}>
          Заявку №{downtime.requestId} буде закрито разом із простоєм.
        </p>
      )}
      {downtime.isFailure && (
        <label className={s.field}>
          Фактичний час ремонту, хв
          <input
            className={s.input}
            type="number"
            value={minutes}
            step="0.1"
            min="0.1"
            onChange={(e) => setMinutes(e.target.value)}
            placeholder="Необов’язково"
          />
          <span className={s.hint}>
            Якщо час не вказано, для MTTR використовується тривалість простою.
          </span>
        </label>
      )}
      <label className={s.field}>
        Коментар
        <textarea
          className={s.textarea}
          value={comment}
          maxLength={1000}
          placeholder="Що сталося і що було зроблено (необов’язково)"
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      <div className={s.counter}>{comment.length} / 1000</div>
    </ActionDialog>
  );
}
