import { useEffect, useState } from "react";
import { getMyStats, SESSION_SAVED_EVENT } from "../lib/api";

// Study streak from Supabase (the current_streak SQL function via my_stats).
// undefined = loading, null = could not load / logged out, number = streak
export default function useServerStreak(userId) {
  const [streak, setStreak] = useState(undefined);

  useEffect(() => {
    if (!userId) {
      setStreak(null);
      return undefined;
    }

    let active = true;
    let latest = 0;

    const load = () => {
      const request = ++latest;
      getMyStats()
        .then((stats) => {
          if (active && request === latest) setStreak(Number(stats.streak) || 0);
        })
        .catch((error) => {
          console.error(error);
          // keep the last good number if a refresh fails
          if (active && request === latest) setStreak((prev) => prev ?? null);
        });
    };

    // refresh after a session is saved, or when you come back to the app
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    load();
    window.addEventListener(SESSION_SAVED_EVENT, load);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.removeEventListener(SESSION_SAVED_EVENT, load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);

  return streak;
}
