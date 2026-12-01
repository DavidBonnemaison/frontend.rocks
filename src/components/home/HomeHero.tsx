import React from 'react';
import { HOME_HERO_EXPERIMENT_ID } from '@/config/home';
import { computeLabPresentation, extractRecordedResults } from '@/components/experiments/logic';
import { Schematic } from '@/components/ui/Schematic/Schematic';
import { getSnapshotsForExperiment } from '@/lib/design/schematics-loader';
import { loadChallenge } from '@/lib/proof/challenge-loader';
import { loadExperimentBundle, loadExperimentIndex } from '@/lib/proof/experiment-bundles';
import { getProofResults } from '@/lib/proof/results-loader';
import type { SearchItem } from '@/lib/search';
import { UI_STRINGS } from '@/lib/ui-strings';
import { HomeHeroDemo } from './HomeHeroDemo';
import { SymptomSearch, type SymptomSearchQuickChip } from './SymptomSearch';

export interface HomeHeroProps {
  quickChips: SymptomSearchQuickChip[];
  fallbackSearchItems: SearchItem[];
}

export function HomeHero({ quickChips, fallbackSearchItems }: HomeHeroProps) {
  const index = loadExperimentIndex();
  const hasExperiment = index.some((entry) => entry.id === HOME_HERO_EXPERIMENT_ID);

  let figureNode: React.ReactNode = null;

  if (hasExperiment) {
    const loaded = loadExperimentBundle(HOME_HERO_EXPERIMENT_ID);
    const { view, ...bundle } = loaded;
    const challenge = loadChallenge(HOME_HERO_EXPERIMENT_ID);
    const recorded = extractRecordedResults(HOME_HERO_EXPERIMENT_ID, getProofResults());
    const { mode, labels, highlightColor } = computeLabPresentation(bundle);

    figureNode = (
      <HomeHeroDemo
        bundle={bundle}
        view={view}
        challenge={challenge}
        recorded={recorded}
        mode={mode}
        layout="single"
        labels={labels}
        highlightColor={highlightColor}
      />
    );
  } else {
    const fallbackSnapshot = getSnapshotsForExperiment(HOME_HERO_EXPERIMENT_ID)[0] ?? null;
    if (fallbackSnapshot) {
      figureNode = (
        <Schematic
          snapshot={fallbackSnapshot}
          width={520}
          label={fallbackSnapshot.caption}
        />
      );
    }
  }

  return (
    <section
      className="home-hero grid-12"
      data-has-figure={figureNode ? 'true' : 'false'}
      aria-labelledby="home-hero-title"
    >
      <div className="home-hero-copy">
        <h1 id="home-hero-title" className="home-hero-title">
          {UI_STRINGS.brand.heroTitle}
        </h1>
        <p className="home-hero-subtitle">{UI_STRINGS.brand.heroSubtitle}</p>
        <SymptomSearch quickChips={quickChips} fallbackItems={fallbackSearchItems} />
      </div>

      {figureNode ? <div className="home-hero-figure">{figureNode}</div> : null}
    </section>
  );
}
