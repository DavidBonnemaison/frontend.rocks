'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ExperimentLabLoader } from '@/components/experiments/ExperimentLabLoader';
import type { ExperimentLabProps } from '@/components/experiments/types';
import type { Json } from '@/lib/proof/define-experiment';
import {
  StepContext,
  type RegisteredStep,
  type StepContextValue,
} from './StepContext';
import './Figure.css';

export type FigureLabData = Omit<
  ExperimentLabProps,
  'layout' | 'params' | 'variant' | 'onObserved'
>;

export interface FigureProps {
  experiment: string;
  question: string;
  figureNumber?: number;
  labData: FigureLabData;
  children: React.ReactNode;
}

function formatObservedValue(value: Json | null): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

export function Figure({
  experiment,
  question,
  figureNumber = 1,
  labData,
  children,
}: FigureProps) {
  const headingId = useId();
  const figureRef = useRef<HTMLElement>(null);
  const stepsRef = useRef<RegisteredStep[]>([]);
  const [steps, setSteps] = useState<RegisteredStep[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [userModified, setUserModified] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const savedBeforePrintIndexRef = useRef<number | null>(null);
  const savedIframeHeightsRef = useRef<Array<{ el: HTMLIFrameElement; prev: string }>>([]);

  const registerStep = useCallback((step: RegisteredStep): number => {
    const existingIdx = stepsRef.current.findIndex((s) => s.id === step.id);
    if (existingIdx >= 0) {
      const next = [...stepsRef.current];
      next[existingIdx] = { ...next[existingIdx], ...step };
      stepsRef.current = next;
      setSteps(next);
      return existingIdx;
    }
    const nextIdx = stepsRef.current.length;
    const next = [...stepsRef.current, step];
    stepsRef.current = next;
    setSteps(next);
    return nextIdx;
  }, []);

  const unregisterStep = useCallback((id: string) => {
    const next = stepsRef.current.filter((s) => s.id !== id);
    stepsRef.current = next;
    setSteps(next);
  }, []);

  const updateStepElement = useCallback((id: string, el: HTMLElement | null) => {
    const target = stepsRef.current.find((s) => s.id === id);
    if (target) {
      target.element = el;
    }
  }, []);

  const activateStep = useCallback((index: number) => {
    setActiveIndex(index);
    setUserModified(false);
  }, []);

  // Single IntersectionObserver per Figure watching all registered steps
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = stepsRef.current
      .map((s, idx) => ({ el: s.element, idx }))
      .filter((entry): entry is { el: HTMLElement; idx: number } => entry.el !== null);
    if (elements.length === 0) return;

    const indexByEl = new Map<Element, number>(elements.map((e) => [e.el, e.idx]));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = indexByEl.get(entry.target);
            if (idx !== undefined) {
              setActiveIndex(idx);
              setUserModified(false);
            }
          }
        }
      },
      { rootMargin: '-45% 0px -45% 0px' }
    );

    for (const { el } of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [steps.length]);

  // US-43.7: beforeprint switches each Figure to its last Step and locks iframe heights; afterprint restores
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforePrint = () => {
      savedBeforePrintIndexRef.current = activeIndex;
      const lastIdx = Math.max(0, stepsRef.current.length - 1);
      setActiveIndex(lastIdx);
      setUserModified(false);

      const container = figureRef.current;
      if (container) {
        const iframes = Array.from(container.querySelectorAll('iframe'));
        savedIframeHeightsRef.current = iframes.map((el) => {
          const prev = el.style.height;
          const rect = el.getBoundingClientRect();
          if (rect.height > 0) {
            el.style.height = `${Math.ceil(rect.height)}px`;
          }
          return { el, prev };
        });
      }
    };

    const handleAfterPrint = () => {
      if (savedBeforePrintIndexRef.current !== null) {
        setActiveIndex(savedBeforePrintIndexRef.current);
        savedBeforePrintIndexRef.current = null;
      }
      for (const { el, prev } of savedIframeHeightsRef.current) {
        el.style.height = prev;
      }
      savedIframeHeightsRef.current = [];
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [activeIndex]);

  const activeStep = steps[activeIndex] ?? steps[0] ?? null;
  const activeParams = useMemo(() => {
    void resetTick;
    return activeStep ? { ...activeStep.params } : undefined;
  }, [activeStep, resetTick]);

  const labLayout: 'single' | 'side-by-side' =
    !activeStep || activeStep.variant === 'both' ? 'side-by-side' : 'single';
  const labVariant: 'treatment' | 'control' | undefined =
    activeStep && activeStep.variant !== 'both' ? activeStep.variant : undefined;

  const handleObserved = useCallback(
    (obs: {
      variant: 'treatment' | 'control';
      params: Record<string, number | boolean | string>;
      value: Json | null;
      source: 'live' | 'recorded';
    }) => {
      const text = formatObservedValue(obs.value);
      if (text) {
        setAnnouncement(`Step ${activeIndex + 1} (${obs.variant}): ${text}`);
      }
    },
    [activeIndex]
  );

  const handleBackToStep = useCallback(() => {
    setUserModified(false);
    setResetTick((t) => t + 1);
  }, []);

  const contextValue = useMemo<StepContextValue>(
    () => ({
      figureNumber,
      activeIndex,
      registerStep,
      unregisterStep,
      updateStepElement,
      activateStep,
    }),
    [figureNumber, activeIndex, registerStep, unregisterStep, updateStepElement, activateStep]
  );

  return (
    <StepContext.Provider value={contextValue}>
      <div
        className="deep-dive-figure-wrap is-wide"
        data-experiment={experiment}
        data-figure-number={figureNumber}
        data-active-step={activeIndex + 1}
      >
        <div className="deep-dive-figure-grid">
          <div className="deep-dive-steps">{children}</div>
          <figure
            ref={figureRef}
            className="deep-dive-figure"
            aria-labelledby={headingId}
            onPointerDown={() => setUserModified(true)}
            onKeyDown={() => setUserModified(true)}
          >
            <div className="deep-dive-figure-header">
              <span className="deep-dive-figure-label mono">
                Figure {String(figureNumber).padStart(2, '0')} · Step {activeIndex + 1}
                {steps.length > 0 ? `/${steps.length}` : ''}
              </span>
              {userModified && (
                <button
                  type="button"
                  className="deep-dive-back-to-step figure-controls mono"
                  onClick={handleBackToStep}
                >
                  Back to step {activeIndex + 1}
                </button>
              )}
            </div>
            <h3 id={headingId} className="deep-dive-figure-question">
              {question}
            </h3>
            <div className="deep-dive-figure-lab">
              <ExperimentLabLoader
                key={`${experiment}-${resetTick}`}
                {...labData}
                figureNumber={figureNumber}
                layout={labLayout}
                params={activeParams}
                variant={labVariant}
                onObserved={handleObserved}
              />
            </div>
            <div className="sr-only" aria-live="polite" aria-atomic="true">
              {announcement}
            </div>
          </figure>
        </div>
      </div>
    </StepContext.Provider>
  );
}
