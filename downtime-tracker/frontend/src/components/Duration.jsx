import { useEffect, useState } from "react";
import { formatDuration } from "../utils/format";

export default function Duration({ downtime }) {
  const live = downtime.isActive && !downtime.deletedAt;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  const seconds = live
    ? (now - Date.parse(downtime.startedAt)) / 1000
    : downtime.durationSeconds;
  return formatDuration(seconds);
}
