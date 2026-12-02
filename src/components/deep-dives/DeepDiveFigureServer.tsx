import React from 'react';
import type { ProofMdxContext } from '@/components/proof/mdx-components';
import { computeLabPresentation, extractRecordedResults } from '@/components/experiments/logic';
import { loadChallenge } from '@/lib/proof/challenge-loader';
import { loadExperimentBundle } from '@/lib/proof/experiment-bundles';
import { getProofResults } from '@/lib/proof/results-loader';
import { Figure } from './Figure';

export interface DeepDiveFigureServerProps {
  experiment: string;
  question: string;
  figureNumber: number;
  ctx?: ProofMdxContext;
  children: React.ReactNode;
}

export function DeepDiveFigureServer({
  experiment,
  question,
  figureNumber,
  ctx,
  children,
}: DeepDiveFigureServerProps) {
  const loaded = loadExperimentBundle(experiment);
  const { view, ...bundle } = loaded;
  const challenge = loadChallenge(experiment);
  const recorded = extractRecordedResults(experiment, getProofResults());
  const { mode, labels, highlightColor } = computeLabPresentation(bundle, ctx);

  return (
    <Figure
      experiment={experiment}
      question={question}
      figureNumber={figureNumber}
      labData={{
        bundle,
        view,
        challenge,
        recorded,
        mode,
        labels,
        highlightColor,
      }}
    >
      {children}
    </Figure>
  );
}
