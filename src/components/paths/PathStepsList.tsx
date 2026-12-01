'use client';

import React, { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button/Button';
import { getExploredConcepts, subscribeProgress } from '@/lib/progress';

export interface PathStepItem {
  id: string;
  title: string;
  tldr: string;
}

export interface PathStepsListProps {
  pathId: string;
  steps: PathStepItem[];
}

const EMPTY: string[] = [];
let cachedExplored: string[] = EMPTY;

function getClientExplored(): string[] {
  const next = getExploredConcepts();
  if (
    next.length === cachedExplored.length &&
    next.every((id, idx) => id === cachedExplored[idx])
  ) {
    return cachedExplored;
  }
  cachedExplored = next;
  return cachedExplored;
}

function getServerExplored(): string[] {
  return EMPTY;
}

export function PathStepsList({ pathId, steps }: PathStepsListProps) {
  const explored = useSyncExternalStore(
    subscribeProgress,
    getClientExplored,
    getServerExplored,
  );
  const exploredSet = new Set(explored);
  const completedCount = steps.filter((s) => exploredSet.has(s.id)).length;
  const nextStep = steps.find((s) => !exploredSet.has(s.id)) ?? steps[0];

  return (
    <div className="path-detail-body">
      {nextStep ? (
        <div className="path-detail-cta">
          <Button variant="primary" href={`/concepts/${nextStep.id}/?path=${pathId}`}>
            {completedCount > 0 ? 'Continue' : 'Start'}
          </Button>
          {completedCount > 0 ? (
            <span className="meta path-detail-progress">
              {completedCount}/{steps.length} explored
            </span>
          ) : null}
        </div>
      ) : null}

      <ol role="list" className="ruled-list path-steps-list">
        {steps.map((step, idx) => {
          const done = exploredSet.has(step.id);
          return (
            <li key={step.id} className="path-step-item">
              <div className="path-step-head">
                <span className="caps path-step-num">Step {idx + 1}</span>
                <span className="meta path-step-state" data-explored={done ? 'true' : 'false'}>
                  {done ? 'Explored' : 'Not explored'}
                </span>
              </div>
              <h2 className="path-step-title">
                <a href={`/concepts/${step.id}/?path=${pathId}`}>{step.title}</a>
              </h2>
              <p className="path-step-tldr">{step.tldr}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
