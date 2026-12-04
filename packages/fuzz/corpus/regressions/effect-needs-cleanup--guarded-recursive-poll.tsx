// rule: effect-needs-cleanup
// weakness: async-lifecycle
// verdict: pass
import { useEffect } from "react";

export function Delivery({ shouldPoll, reload }) {
  useEffect(() => {
    if (!shouldPoll) return;
    let active = true;
    let timer;
    function scheduleNextRead() {
      timer = setTimeout(async () => {
        await reload().catch(() => undefined);
        if (active) scheduleNextRead();
      }, 5000);
    }
    scheduleNextRead();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [reload, shouldPoll]);
  return null;
}
