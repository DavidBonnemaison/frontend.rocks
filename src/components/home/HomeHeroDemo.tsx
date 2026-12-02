'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExperimentLabLoader } from '@/components/experiments/ExperimentLabLoader';
import { getDefaultParams, type ParamValues } from '@/components/experiments/logic';
import type { ExperimentLabProps } from '@/components/experiments/types';
import { whenActivated } from '@/lib/activation';

export type HomeHeroDemoProps = Omit<ExperimentLabProps, 'params' | 'variant'>;

export function HomeHeroDemo(props: HomeHeroDemoProps) {
  const { bundle } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const stoppedRef = useRef(false);

  let firstRangeEntry: { key: string; def: Extract<NonNullable<typeof bundle.params>[string], { kind: 'range' }> } | null = null;
  if (bundle.params) {
    for (const [key, def] of Object.entries(bundle.params)) {
      if (def.kind === 'range') {
        firstRangeEntry = { key, def };
        break;
      }
    }
  }

  const [demoActive, setDemoActive] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || stoppedRef.current) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let visible = false;
    let activated = false;
    let timer: number | null = null;

    const startTimer = () => {
      if (timer !== null || stoppedRef.current || !visible || !activated) return;
      timer = window.setInterval(() => {
        if (stoppedRef.current || !visible) return;
        setStepIndex((n) => n + 1);
      }, 3000);
    };

    const stopTimer = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              visible = Boolean(entry?.isIntersecting);
              if (visible) startTimer();
              else stopTimer();
            },
            { threshold: 0.25 },
          )
        : null;

    if (observer) {
      observer.observe(el);
    } else {
      visible = true;
    }

    whenActivated(() => {
      activated = true;
      if (visible) startTimer();
    });

    return () => {
      stopTimer();
      observer?.disconnect();
    };
  }, []);

  const stopDemoForever = () => {
    if (!stoppedRef.current) {
      stoppedRef.current = true;
      setDemoActive(false);
    }
  };

  const demoParams = useMemo<ParamValues | undefined>(() => {
    if (!demoActive || !firstRangeEntry) return undefined;
    const base = getDefaultParams(bundle, props.initialParams);
    const { key, def } = firstRangeEntry;
    const values = [def.min, def.max];
    return { ...base, [key]: values[stepIndex % values.length] };
  }, [demoActive, firstRangeEntry, bundle, props.initialParams, stepIndex]);

  const demoVariant: 'treatment' | 'control' | undefined = useMemo(() => {
    if (!demoActive || firstRangeEntry) return undefined;
    return stepIndex % 2 === 0 ? 'treatment' : 'control';
  }, [demoActive, firstRangeEntry, stepIndex]);

  return (
    <div
      ref={containerRef}
      className="home-hero-demo"
      data-demo-step={stepIndex}
      onPointerDownCapture={stopDemoForever}
      onFocusCapture={stopDemoForever}
      onKeyDownCapture={stopDemoForever}
    >
      <ExperimentLabLoader
        {...props}
        params={demoParams}
        variant={demoVariant}
      />
    </div>
  );
}
