export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds ?? 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} год ${m} хв`;
  if (m > 0) return `${m} хв`;
  return `${s} с`;
}

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString("uk-UA", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";

// Дата для <input type="date"> у локальному часі
export function toInputDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// "від" включно, "до" включно за днем (на бекенд іде початок наступної доби)
export function periodToParams(from, to) {
  const p = {};
  if (from) p.from = new Date(`${from}T00:00:00`).toISOString();
  if (to) {
    const d = new Date(`${to}T00:00:00`);
    d.setDate(d.getDate() + 1);
    p.to = d.toISOString();
  }
  return p;
}

export const ROLE_LABELS = {
  line_manager: "Керівник лінії",
  technician: "Технічний відділ",
  engineer: "Інженер",
  admin: "Адмін",
};
