# Downtime Manager — вебклієнт

[Інструкція запуску сервера, PostgreSQL та клієнта](../../README.md)

Після налаштування сервера в цьому каталозі виконайте `npm ci` і `npm run dev`. Адреса клієнта — [localhost:5173](http://localhost:5173). Запити `/api` проксіюються на сервер через [vite.config.js](vite.config.js).

- `npm test` перевіряє обробку дат, тривалості та права на завершення простою.
- `npm run lint` виконує статичну перевірку.
- `npm run build` збирає клієнт у `dist`.

Для розміщення зібраного клієнта на сервері спрямуйте `/api` на Express, а запити сторінок React Router — на `index.html`.
