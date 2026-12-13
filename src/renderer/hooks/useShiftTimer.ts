import { useEffect, useState } from 'react';

export function useShiftTimer(shiftStartedAt: string, dailyTargetMinutes: number) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const startMs = new Date(shiftStartedAt).getTime();
    if (Number.isNaN(startMs)) return;

    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [shiftStartedAt]);

  const targetSec = Math.max(60, dailyTargetMinutes * 60);
  const progressPercent = Math.min(100, Math.round((elapsedSec / targetSec) * 100));
  const remainingMinutes = Math.max(0, Math.ceil((targetSec - elapsedSec) / 60));

  return {
    elapsedSec,
    progressPercent,
    remainingMinutes,
  };
}