import React from 'react';
import { PieceBlock } from '@/components/ui/PieceBlock/PieceBlock';
import type { PieceColor } from '@/lib/design/piece-colors';
import type { GeometrySnapshot } from '@/lib/design/schematic-snapshot';

export interface HomePieceSummary {
  kind: 'deep-dive' | 'autopsy';
  id: string;
  href: string;
  number: string;
  kicker: string;
  label: string;
  title: string;
  dek: string;
  pieceColor: PieceColor;
  schematic: GeometrySnapshot | null;
}

export interface HomeFeaturedPieceProps {
  piece: HomePieceSummary | null;
}

export function HomeFeaturedPiece({ piece }: HomeFeaturedPieceProps) {
  if (!piece) return null;

  return (
    <section className="home-section home-featured" aria-label="Featured piece">
      <div className="home-section-kicker caps">{piece.label}</div>
      <PieceBlock
        size="hero"
        titleAs="h2"
        color={piece.pieceColor}
        number={piece.number}
        kicker={piece.kicker}
        title={piece.title}
        dek={piece.dek}
        schematic={piece.schematic}
        href={piece.href}
      />
    </section>
  );
}
