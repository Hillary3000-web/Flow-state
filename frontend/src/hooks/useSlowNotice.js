import { useEffect, useState } from 'react';

/** True once `active` has stayed true for `delay` ms, e.g. while a cold-starting server wakes up. */
export default function useSlowNotice(active, delay = 4000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    const id = setTimeout(() => setSlow(true), delay);
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [active, delay]);
  return active && slow;
}
