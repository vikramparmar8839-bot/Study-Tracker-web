import { useEffect, useState } from "react";
import { getMyStats, SESSION_SAVED_EVENT } from "../lib/api";

// Your study numbers from Supabase (the my_stats function): today, this week and streak.
// These are the same totals the group leaderboards use, so every group agrees with the dashboard.
// undefined = loading, null = could not load / logged out, object = { todaySec, weekSec, streak }
export default function useServerStats(userId) {
  const [stats, setStats] = useState(undefined);

  useEffect(() => {
    if (!userId) {
      setStats(null);
      return undefined;
    }

    let active = true;
    let latest = 0;

    const load = () => {
      const request = ++latest;
      getMyStats()
        .then((next) => {
          if (active && request === latest) setStats(next);
        })
        .catch((error) => {
          console.error(error);
          // keep the last good numbers if a refresh fails
          if (active && request === latest) setStats((prev) => prev ?? null);
        });
    };

    // refresh after a session is saved, or when you come back to the app
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    load();
    window.addEventListener(SESSION_SAVED_EVENT, load);
    document.addEventListener("visibilitychange", onVisible);

    // a new day starts at local midnight, so re-ask the server then
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 5, 0);
    const midnightTimer = setTimeout(load, midnight - now);

    return () => {
      active = false;
      clearTimeout(midnightTimer);
      window.removeEventListener(SESSION_SAVED_EVENT, load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);

  return stats;
}
