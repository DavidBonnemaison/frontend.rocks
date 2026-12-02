import React from 'react';
import { PieceBlock } from '@/components/ui/PieceBlock/PieceBlock';
import type { HomePieceSummary } from './HomeFeaturedPiece';

export interface HomePiecesProps {
  pieces: HomePieceSummary[];
}

export function HomePieces({ pieces }: HomePiecesProps) {
  if (pieces.length === 0) return null;

  return (
    <section className="home-section" aria-labelledby="home-pieces-title">
      <div className="home-section-head">
        <h2 id="home-pieces-title" className="home-section-label caps">
          Autopsies &amp; Deep Dives
        </h2>
        <a href="/autopsies/" className="home-section-all caps">
          All autopsies →
        </a>
      </div>

      <div className="home-pieces-rail" tabIndex={0} role="region" aria-label="Pieces">
        <div className="home-pieces-grid">
          {pieces.map((piece) => (
            <div key={`${piece.kind}:${piece.id}`} className="home-piece-tile">
              <PieceBlock
                size="tile"
                titleAs="h3"
                color={piece.pieceColor}
                number={piece.number}
                kicker={piece.kicker}
                title={piece.title}
                dek={piece.dek}
                schematic={piece.schematic}
                href={piece.href}
                viewTransitionName={`piece-${piece.id}`}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
