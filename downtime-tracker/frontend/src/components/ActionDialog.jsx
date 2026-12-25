import Modal from "./Modal";
import s from "../pages/Page.module.css";

export default function ActionDialog({
  title,
  submitLabel,
  danger,
  mutation,
  onClose,
  onSubmit,
  children,
}) {
  return (
    <Modal title={title} tone={danger ? "danger" : undefined} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!mutation.isPending) onSubmit();
        }}
      >
        {children}
        {mutation.error && (
          <p className={s.error} role="alert">
            {mutation.error.message}
          </p>
        )}
        <div className={s.dialogActions}>
          <button type="button" className={s.buttonSecondary} onClick={onClose}>
            Скасувати
          </button>
          <button
            className={danger ? s.buttonDanger : s.button}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Збереження…" : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
