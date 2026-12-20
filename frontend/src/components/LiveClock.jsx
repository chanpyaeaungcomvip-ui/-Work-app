import { useEffect, useState } from 'react';

export function formatYangon(date = new Date()) {
  return date.toLocaleString('en-GB', {
    timeZone: 'Asia/Yangon',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export default function LiveClock({ className = '' }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <time dateTime={now.toISOString()} className={className}>
      {formatYangon(now)}
    </time>
  );
}
