import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExperimentLab } from '@/components/experiments/ExperimentLab';
import { computeLabPresentation, extractRecordedResults } from '@/components/experiments/logic';
import { loadChallenge } from '@/lib/proof/challenge-loader';
import { loadExperimentBundle, loadExperimentIndex } from '@/lib/proof/experiment-bundles';
import { getProofResults } from '@/lib/proof/results-loader';
import { AtelierRunAll } from './atelier-run-all';

export async function generateStaticParams() {
  return loadExperimentIndex().map((entry) => ({ id: entry.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const bundle = loadExperimentBundle(id);
    return {
      title: `${bundle.title} | Experiment | frontend.rocks`,
      robots: {
        index: false,
        follow: false,
      },
    };
  } catch {
    return {
      title: 'Experiment | frontend.rocks',
      robots: {
        index: false,
        follow: false,
      },
    };
  }
}

export default async function ExperimentAtelierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let loaded;
  try {
    loaded = loadExperimentBundle(id);
  } catch {
    notFound();
  }

  const { view, ...bundle } = loaded;
  const challenge = loadChallenge(id);
  const recorded = extractRecordedResults(id, getProofResults());
  const { mode, labels, highlightColor } = computeLabPresentation(bundle);

  return (
    <main className="container" style={{ maxWidth: '1040px', margin: '0 auto', padding: '2rem 1rem' }}>
      <ExperimentLab
        bundle={bundle}
        view={view}
        challenge={challenge}
        recorded={recorded}
        mode={mode}
        layout="side-by-side"
        labels={labels}
        highlightColor={highlightColor}
      />
      <AtelierRunAll bundle={bundle} />
    </main>
  );
}
