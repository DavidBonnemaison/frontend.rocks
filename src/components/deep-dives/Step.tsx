'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { useStepContext, type StepParams, type StepVariant } from './StepContext';

export interface StepProps {
  params?: StepParams;
  variant?: StepVariant;
  children: React.ReactNode;
}

export function Step({ params = {}, variant = 'both', children }: StepProps) {
  const reactId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const { figureNumber, activeIndex, registerStep, unregisterStep, updateStepElement, activateStep } =
    useStepContext();
  const [stepIndex, setStepIndex] = useState<number>(-1);

  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    const idx = registerStep({
      id: reactId,
      params,
      variant,
      element: sectionRef.current,
    });
    setStepIndex(idx);
    return () => {
      unregisterStep(reactId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reactId, paramsKey, variant]);

  useEffect(() => {
    updateStepElement(reactId, sectionRef.current);
  }, [reactId, updateStepElement]);

  const isActive = stepIndex >= 0 && stepIndex === activeIndex;
  const displayNumber = stepIndex >= 0 ? stepIndex + 1 : 1;
  const anchorId =
    figureNumber <= 1 ? `step-${displayNumber}` : `figure-${figureNumber}-step-${displayNumber}`;

  return (
    <section
      ref={sectionRef}
      id={anchorId}
      className="deep-dive-step"
      aria-current={isActive ? 'step' : undefined}
      data-step-index={stepIndex >= 0 ? stepIndex : undefined}
      data-active={isActive ? 'true' : 'false'}
      tabIndex={-1}
      onFocus={() => {
        if (stepIndex >= 0) activateStep(stepIndex);
      }}
    >
      <div className="deep-dive-step-meta">
        <a
          href={`#${anchorId}`}
          className="deep-dive-step-anchor mono"
          onClick={() => {
            if (stepIndex >= 0) activateStep(stepIndex);
          }}
        >
          Step {displayNumber}
        </a>
      </div>
      <div className="deep-dive-step-body">{children}</div>
    </section>
  );
}
