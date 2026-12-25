import s from "../pages/Page.module.css";

export default function QueryError({ query }) {
  if (!query.isError) return null;
  return (
    <div role="alert" className={s.queryError}>
      <span>{query.error.message}</span>
      <button
        type="button"
        className={s.buttonSmallNeutral}
        disabled={query.isFetching}
        onClick={() => query.refetch()}
      >
        {query.isFetching ? "Оновлення…" : "Повторити"}
      </button>
    </div>
  );
}
