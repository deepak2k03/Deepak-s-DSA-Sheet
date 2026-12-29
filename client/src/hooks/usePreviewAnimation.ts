import { useEffect, useRef, useState } from 'react';

export interface UsePreviewAnimationOptions {
  isActive: boolean;
  reducedMotion: boolean;
  stepDurationsMs: number[];
  intentDelayMs?: number;
  inView?: boolean;
}

/**
 * Drives deterministic, interruptible, multi-step preview animations when a card is hovered
 * or keyboard-focused. Immediately cancels timers and restores step 0 on pointer leave,
 * tab blur, visibility change, or viewport exit so zero background loops stay running.
 */
export function usePreviewAnimation({
  isActive,
  reducedMotion,
  stepDurationsMs,
  intentDelayMs = 80,
  inView = true,
}: UsePreviewAnimationOptions): { step: number; cycle: number; isAnimating: boolean } {
  const [step, setStep] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [isVisibleTab, setIsVisibleTab] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const timerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleVisibility = () => {
      setIsVisibleTab(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const shouldRun = isActive && !reducedMotion && inView && isVisibleTab && stepDurationsMs.length > 0;

  useEffect(() => {
    runIdRef.current += 1;
    const currentRunId = runIdRef.current;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!shouldRun) {
      setStep(0);
      return undefined;
    }

    const totalSteps = stepDurationsMs.length;

    const scheduleStep = (stepIndex: number, delayMs: number) => {
      timerRef.current = window.setTimeout(() => {
        if (runIdRef.current !== currentRunId) return;
        const resolvedStep = stepIndex > totalSteps ? 1 : stepIndex;
        if (stepIndex > totalSteps) {
          setCycle((c) => c + 1);
        }
        setStep(resolvedStep);
        const duration = stepDurationsMs[resolvedStep - 1] ?? 450;
        scheduleStep(resolvedStep + 1, duration);
      }, delayMs);
    };

    // Small hover-intent delay avoids starting animations while sweeping cursor rapidly across cards
    scheduleStep(1, intentDelayMs);

    return () => {
      runIdRef.current += 1;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [shouldRun, intentDelayMs, stepDurationsMs]);

  return {
    step: shouldRun ? step : 0,
    cycle,
    isAnimating: shouldRun && step > 0,
  };
}
