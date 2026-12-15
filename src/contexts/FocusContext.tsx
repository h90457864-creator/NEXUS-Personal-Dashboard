import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { focusService } from '@/services/db';
import { todayISO } from '@/hooks/useAsync';

export type FocusMode = 'focus' | 'short_break' | 'long_break';

const PRESETS: Record<FocusMode, { label: string; minutes: number }> = {
  focus: { label: 'Focus', minutes: 25 },
  short_break: { label: 'Short break', minutes: 5 },
  long_break: { label: 'Long break', minutes: 15 },
};

interface FocusContextValue {
  mode: FocusMode;
  setMode: (m: FocusMode) => void;
  customMinutes: number | null;
  setCustomMinutes: (m: number | null) => void;
  remaining: number; // seconds
  running: boolean;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  complete: () => Promise<void>;
  active: boolean;
}

const FocusContext = createContext<FocusContextValue | undefined>(undefined);

export function FocusProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<FocusMode>('focus');
  const [customMinutes, setCustomMinutes] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(PRESETS.focus.minutes * 60);
  const [running, setRunning] = useState(false);
  const deadlineRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  const totalSeconds = (customMinutes ?? PRESETS[mode].minutes) * 60;

  useEffect(() => {
    if (running) {
      intervalRef.current = window.setInterval(() => {
        if (deadlineRef.current === null) return;
        const left = Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000));
        setRemaining(left);
        if (left === 0) {
          setRunning(false);
          deadlineRef.current = null;
          if (mode === 'focus') void completeSession();
          else toast.info('Break finished — ready for another focus session?');
        }
      }, 250);
    }
    return () => { if (intervalRef.current) window.clearInterval(intervalRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode]);

  // Deadline is derived from wall-clock so the countdown survives page navigation
  const start = () => {
    deadlineRef.current = Date.now() + remaining * 1000;
    setRunning(true);
  };

  const pause = () => {
    setRunning(false);
    deadlineRef.current = null;
  };

  const resume = () => start();

  const reset = () => {
    setRunning(false);
    deadlineRef.current = null;
    setRemaining(totalSeconds);
  };

  const setMode = (m: FocusMode) => {
    setModeState(m);
    setRunning(false);
    deadlineRef.current = null;
    setRemaining((customMinutes ?? PRESETS[m].minutes) * 60);
  };

  const completeSession = async () => {
    const elapsed = totalSeconds - remaining;
    if (mode !== 'focus' || elapsed < 60) {
      toast.info('Session too short to record (minimum 1 minute).');
      return;
    }
    const minutes = Math.max(1, Math.round(elapsed / 60));
    const { error } = await focusService.createSession(minutes, todayISO());
    if (error) {
      toast.error(`Focus completed but could not be saved: ${error}`);
      return;
    }
    toast.success(`Focus session complete — ${minutes} min recorded.`);
    setRemaining(totalSeconds);
    window.dispatchEvent(new Event('nexus-focus-saved'));
  };

  const complete = async () => {
    setRunning(false);
    deadlineRef.current = null;
    await completeSession();
  };

  const value = useMemo<FocusContextValue>(
    () => ({
      mode, setMode, customMinutes, setCustomMinutes, remaining, running,
      start, pause, resume, reset, complete,
      active: running || remaining < totalSeconds,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, customMinutes, remaining, running]
  );

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

export function useFocusTimer() {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocusTimer must be used within FocusProvider');
  return ctx;
}

export { PRESETS as FOCUS_PRESETS };
