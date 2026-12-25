import { z } from "zod";

export const id = z.coerce.number().int().positive().max(2147483647);

const offset = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Kyiv",
  timeZoneName: "longOffset",
});
export function kyivMidnight(day) {
  const probe = Date.parse(day + "T00:00:00Z") - 3 * 3600000;
  const zone = offset
    .formatToParts(probe)
    .find((p) => p.type === "timeZoneName").value;
  return new Date(day + "T00:00:00" + zone.slice(3));
}

const instant = z
  .union([
    z.iso.date().transform(kyivMidnight),
    z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  ])
  .pipe(z.date());

const reportFilters = {
  from: instant.optional(),
  to: instant.optional(),
  lineId: id.optional(),
  equipmentId: id.optional(),
  reasonId: id.optional(),
};

export function filterSchema(extra = {}) {
  return z
    .object({ ...reportFilters, ...extra })
    .refine(({ from, to }) => !from || !to || from < to, {
      message: "Початок періоду має бути раніше за кінець",
    });
}

export function filterError(parsed) {
  const issue = parsed.error.issues[0];
  return {
    error:
      issue.code === "custom"
        ? issue.message
        : "Перевірте дати й параметри фільтрів",
  };
}
