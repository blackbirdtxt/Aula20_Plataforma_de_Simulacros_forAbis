"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { formatClock } from "./examShared";

export const ExamCountdownTimer = memo(function ExamCountdownTimer({
  endMs,
  isExamFinished,
  onTimeExpired,
}: {
  endMs: number;
  isExamFinished: boolean;
  onTimeExpired: () => void;
}) {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    function tick() {
      const secs = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current && !isExamFinished) {
        autoSubmittedRef.current = true;
        onTimeExpired();
      }
    }

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [endMs, isExamFinished, onTimeExpired]);

  const isUrgentTime = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <div
      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-xs font-extrabold sm:px-3 sm:text-sm ${
        isUrgentTime ? "bg-red-100 text-red-800" : "bg-slate-900 text-white"
      }`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
      <span>
        {remainingSeconds === null ? "--:--:--" : formatClock(remainingSeconds)}
      </span>
    </div>
  );
});
