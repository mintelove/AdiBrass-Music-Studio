import { useEffect, useState } from 'react';
import { formatStudioDate, formatStudioTime, getStudioGreeting } from '../utils/timezone';

export function useClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return {
    now,
    time: formatStudioTime(now),
    date: formatStudioDate(now),
    greeting: getStudioGreeting(now),
  };
}
