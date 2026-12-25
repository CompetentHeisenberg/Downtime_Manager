import { useEffect, useId, useRef } from "react";
import s from "./Modal.module.css";

export default function Modal({ title, tone, onClose, children }) {
  const titleId = useId();
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function handleClick(e) {
    if (e.target === ref.current) onClose();
  }

  const className = tone === "danger" ? `${s.dialog} ${s.danger}` : s.dialog;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={className}
      onClose={onClose}
      onClick={handleClick}
    >
      <div className={s.body}>
        <h2 id={titleId} className={s.title}>
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
