import type { Domain, RelationType } from './schemas';

export interface MapLayoutNode {
  id: string;
  x: number;
  y: number;
  r: number;
  domain: Domain;
  title: string;
  inDegree: number;
}

export interface MapLayoutEdge {
  source: string;
  target: string;
  type: RelationType;
}

export interface MapLayoutDomainLabel {
  domain: Domain;
  x: number;
  y: number;
}

export interface MapLayout {
  schemaVersion: 1;
  viewBox: [number, number, number, number];
  nodes: MapLayoutNode[];
  edges: MapLayoutEdge[];
  domainLabels: MapLayoutDomainLabel[];
}

export interface MapConceptMeta {
  id: string;
  tldr: string;
  claimCount: number;
}
