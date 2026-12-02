'use client';

import { createContext, useContext } from 'react';

export type StepVariant = 'treatment' | 'control' | 'both';
export type StepParams = Record<string, number | boolean | string>;

export interface RegisteredStep {
  id: string;
  params: StepParams;
  variant: StepVariant;
  element: HTMLElement | null;
}

export interface StepContextValue {
  figureNumber: number;
  activeIndex: number;
  registerStep: (step: RegisteredStep) => number;
  unregisterStep: (id: string) => void;
  updateStepElement: (id: string, el: HTMLElement | null) => void;
  activateStep: (index: number) => void;
}

export const StepContext = createContext<StepContextValue | null>(null);

export function useStepContext(): StepContextValue {
  const ctx = useContext(StepContext);
  if (!ctx) {
    throw new Error('<Step> must be rendered inside a <Figure>.');
  }
  return ctx;
}
