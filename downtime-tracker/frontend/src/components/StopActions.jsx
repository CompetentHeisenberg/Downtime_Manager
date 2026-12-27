import { useState } from "react";
import { useAuth } from "../auth/useAuth";
import { useRepair } from "../api/hooks";
import { canEndDowntime } from "../utils/format";
import EndDialog from "./EndDialog";
import s from "../pages/Page.module.css";

export default function StopActions({ stop }) {
  const { user } = useAuth();
  const repair = useRepair();
  const [ending, setEnding] = useState(false);
  if (!canEndDowntime(user, stop)) return null;
  const accept = Boolean(stop.requestId);
  const available =
    stop.isFailure &&
    !stop.acceptedAt &&
    (!accept || user.role !== "line_manager");
  return (
    <div>
      <div className={s.actions}>
        {available && (
          <button
            className={s.button}
            disabled={
              repair.isPending ||
              (repair.isSuccess && repair.variables.accept === accept)
            }
            onClick={() => repair.mutate({ id: stop.id, accept })}
          >
            {accept ? "Взяти в роботу" : "Створити заявку"}
          </button>
        )}
        <button className={s.buttonSecondary} onClick={() => setEnding(true)}>
          Завершити простій
        </button>
      </div>
      {repair.isError && (
        <p className={s.error} role="alert">
          {repair.error.message}
        </p>
      )}
      {ending && <EndDialog downtime={stop} onClose={() => setEnding(false)} />}
    </div>
  );
}
