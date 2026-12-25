import { useState } from "react";
import s from "../pages/Page.module.css";

export default function PasswordInput({ id, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={s.inline}>
      <input
        {...props}
        className={s.input}
        id={id}
        type={visible ? "text" : "password"}
      />
      <button
        type="button"
        className={s.buttonSmallNeutral}
        aria-controls={id}
        aria-label={visible ? "Приховати пароль" : "Показати пароль"}
        onClick={() => setVisible(!visible)}
      >
        {visible ? "Сховати" : "Показати"}
      </button>
    </div>
  );
}
