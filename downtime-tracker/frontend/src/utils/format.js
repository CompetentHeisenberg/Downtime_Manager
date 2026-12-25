export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds ?? 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} год ${m} хв`;
  if (m > 0) return s % 60 ? `${m} хв ${s % 60} с` : `${m} хв`;
  return `${s} с`;
}

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString("uk-UA", {
        timeZone: "Europe/Kyiv",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";

const kyivDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toInputDate(d) {
  return kyivDay.format(d);
}

export function shiftDay(day, days) {
  const date = new Date(day + "T00:00:00Z");
  if (!Number.isFinite(date.getTime())) return day;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function periodToParams(from, to) {
  const params = {};
  if (from) params.from = from;
  if (to) params.to = shiftDay(to, 1);
  return params;
}

export function canEndDowntime(user, downtime) {
  return Boolean(
    user &&
    downtime.isActive &&
    !downtime.deletedAt &&
    (["admin", "technician", "engineer"].includes(user.role) ||
      (user.role === "line_manager" && downtime.lineId === user.lineId)),
  );
}

export const ROLE_LABELS = {
  line_manager: "Керівник лінії",
  technician: "Технічний відділ",
  engineer: "Інженер",
  admin: "Адмін",
};
