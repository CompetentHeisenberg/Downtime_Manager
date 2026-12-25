export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body } = {}) {
  let res;
  let data;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "include",
      signal: AbortSignal.timeout(20000),
    });
    if (res.status !== 204) data = await res.json();
  } catch (error) {
    throw new ApiError(
      res?.status || 0,
      error.name === "TimeoutError"
        ? "Сервер не відповів вчасно. Перевірте з’єднання."
        : "Не вдалося отримати відповідь сервера. Перевірте з’єднання.",
    );
  }
  if (!res.ok) throw new ApiError(res.status, data?.error || "Помилка запиту");
  return data;
}
