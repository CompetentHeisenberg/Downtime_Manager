export const levels = {
  critical: "Критична",
  high: "Висока",
  warning: "Попередження",
  normal: "У межах порога",
};

export function evaluate(profile, seconds) {
  if (!profile?.limitSeconds || !Number.isFinite(seconds) || seconds < 0)
    return null;
  if (
    seconds <= profile.thresholdSeconds ||
    seconds < profile.ratioFloorSeconds
  )
    return "normal";
  if (seconds >= profile.criticalSeconds) return "critical";
  if (seconds >= profile.highSeconds) return "high";
  return "warning";
}

export function recommendation(item) {
  if (item.isActive) {
    if (item.isFailure) {
      if (item.acceptedAt)
        return "Уточніть у виконавця очікуваний час завершення ремонту та причину затримки.";
      if (item.requestId)
        return "Заявка очікує виконавця. Узгодьте пріоритет з технічним відділом.";
      return "Створіть заявку на ремонт і повідомте технічний відділ про тривалість зупинки.";
    }
    return "З’ясуйте з керівником лінії причину затримки та час відновлення роботи.";
  }
  if (item.occurrences > 1)
    return "Зупинка з цієї причини повторюється. Зіставте коментарі в історії машини та перевірте, чи усунуто першопричину.";
  if (item.isFailure)
    return "Зіставте фактичний час ремонту із загальною тривалістю зупинки. Перевірте, скільки часу пішло на очікування виконавця або запчастин.";
  return "Зіставте тривалість зупинки з графіком зміни та перевірте, чи правильно вказано причину.";
}

export function selectAnomalies(rows, { status, severity, search, sort }) {
  const query = search.trim().toLowerCase();
  const matches = rows.filter(
    (a) =>
      (!status || (status === "active" ? a.isActive : !a.isActive)) &&
      (!severity || a.severity === severity) &&
      [a.equipmentName, a.lineName, a.reasonName].some((v) =>
        v.toLowerCase().includes(query),
      ),
  );
  if (sort === "excess")
    return matches.sort((a, b) => b.excessSeconds - a.excessSeconds);
  if (sort === "latest")
    return matches.sort(
      (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
    );
  return matches.sort(
    (a, b) =>
      Number(b.isActive) - Number(a.isActive) ||
      b.durationSeconds / b.limitSeconds - a.durationSeconds / a.limitSeconds,
  );
}
