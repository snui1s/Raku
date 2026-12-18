import { useEffect, useState } from "react";

// True while the window is narrower than `limit` px. Two panes side by side need room.
export function useNarrow(limit = 900): boolean {
  const [narrow, setNarrow] = useState(() => window.innerWidth < limit);
  useEffect(() => {
    const update = () => setNarrow(window.innerWidth < limit);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [limit]);
  return narrow;
}
