const paths = {
  plant: "M3 21V10l6 3V9l6 3V4h4l2 17H3ZM7 17h1m3 0h1m3 0h1",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  chart: "M4 3v17h17M9 15v-3m5 3V5m5 10V9",
  wave: "M2 12h5l3-8 4 16 3-8h5",
  users:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 3q5 1 5 7",
  book: "M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12m-2-4v4M9 7h6",
  refresh:
    "M20 9a8.5 8.5 0 0 0-15-3L3 9m0-6v6h6m-5 6a8.5 8.5 0 0 0 15 3l2-3m0 6v-6h-6",
  play: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M10 8.5l5.5 3.5-5.5 3.5z",
  pause: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M10 9v6m4-6v6",
  tool: "M21 6l-4 4-3-3 4-4a6 6 0 0 0-8 7l-7 7a2.8 2.8 0 0 0 4 4l7-7a6 6 0 0 0 7-8z",
  gauge: "M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6M6 12h1m5-6v1",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  right: "M9 6l6 6-6 6",
  check: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6",
  alert:
    "M10.4 4a1.8 1.8 0 0 1 3.2 0l8 14a1.8 1.8 0 0 1-1.6 2.7H4A1.8 1.8 0 0 1 2.4 18zM12 9v4m0 3v.2",
  sliders:
    "M3 7h10m4 0h4M3 17h4m4 0h10M17 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  download: "M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5",
  logout: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
};
export default function Icon({ name, size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
