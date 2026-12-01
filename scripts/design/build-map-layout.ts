import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { getAllConcepts, type LoadedConcept } from '../../src/lib/content-loader';
import type {
  MapLayout,
  MapLayoutDomainLabel,
  MapLayoutEdge,
  MapLayoutNode,
} from '../../src/lib/map-layout-types';
import { PUBLIC_DIR } from '../../src/lib/paths';
import { DOMAIN_VALUES, type Domain, type RelationType } from '../../src/lib/schemas';

const ANCHOR_RADIUS = 420;
const ITERATIONS = 500;
const SEED = 0xf00d;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

interface SimNode extends SimulationNodeDatum {
  id: string;
  domain: Domain;
  title: string;
  inDegree: number;
  r: number;
  anchorX: number;
  anchorY: number;
}

interface SimEdge extends SimulationLinkDatum<SimNode> {
  source: string | SimNode;
  target: string | SimNode;
  type: RelationType;
}

export function computeMapLayout(conceptsInput?: LoadedConcept[]): MapLayout {
  const all = conceptsInput ?? getAllConcepts();
  const proven = all.filter((c) => c.frontmatter.proof_status === 'proven');
  const concepts = (proven.length > 0 ? proven : all)
    .slice()
    .sort((a, b) => a.frontmatter.id.localeCompare(b.frontmatter.id));

  const conceptIds = new Set(concepts.map((c) => c.frontmatter.id));
  const inDegreeMap = new Map<string, number>();
  const rawEdges: MapLayoutEdge[] = [];

  for (const c of concepts) {
    for (const rel of c.frontmatter.relations) {
      if (!conceptIds.has(rel.target_id)) continue;
      inDegreeMap.set(rel.target_id, (inDegreeMap.get(rel.target_id) ?? 0) + 1);
      rawEdges.push({
        source: c.frontmatter.id,
        target: rel.target_id,
        type: rel.type,
      });
    }
  }

  const domainIndexMap = new Map<Domain, number>(DOMAIN_VALUES.map((d, idx) => [d, idx]));

  const simNodes: SimNode[] = concepts.map((c) => {
    const id = c.frontmatter.id;
    const domain = c.frontmatter.domain;
    const domainIdx = domainIndexMap.get(domain) ?? 0;
    const baseAngle = (domainIdx * 2 * Math.PI) / DOMAIN_VALUES.length;
    const anchorX = Math.cos(baseAngle) * ANCHOR_RADIUS;
    const anchorY = Math.sin(baseAngle) * ANCHOR_RADIUS;

    const h = hashId(id);
    const jitterAngle = ((h & 0xffff) / 0xffff) * 2 * Math.PI;
    const jitterRadius = 24 + (((h >>> 16) & 0xff) / 255) * 40;
    const inDegree = inDegreeMap.get(id) ?? 0;
    const r = round1(4 + 1.6 * Math.sqrt(inDegree));

    return {
      id,
      domain,
      title: c.frontmatter.title,
      inDegree,
      r,
      anchorX,
      anchorY,
      x: anchorX + Math.cos(jitterAngle) * jitterRadius,
      y: anchorY + Math.sin(jitterAngle) * jitterRadius,
    };
  });

  const simEdges: SimEdge[] = rawEdges.map((e) => ({
    source: e.source,
    target: e.target,
    type: e.type,
  }));

  const simulation = forceSimulation<SimNode>(simNodes)
    .randomSource(mulberry32(SEED))
    .force(
      'link',
      forceLink<SimNode, SimEdge>(simEdges)
        .id((d) => d.id)
        .distance(70)
        .strength((link) => (link.type === 'requires' ? 0.7 : 0.4)),
    )
    .force('charge', forceManyBody<SimNode>().strength(-140))
    .force('collide', forceCollide<SimNode>((d) => d.r + 8))
    .force('x', forceX<SimNode>((d) => d.anchorX).strength(0.08))
    .force('y', forceY<SimNode>((d) => d.anchorY).strength(0.08))
    .stop();

  for (let i = 0; i < ITERATIONS; i++) {
    simulation.tick();
  }

  const nodes: MapLayoutNode[] = simNodes.map((n) => ({
    id: n.id,
    x: round1(n.x ?? 0),
    y: round1(n.y ?? 0),
    r: n.r,
    domain: n.domain,
    title: n.title,
    inDegree: n.inDegree,
  }));

  const domainAccum = new Map<Domain, { sumX: number; sumY: number; count: number }>();
  for (const n of nodes) {
    const acc = domainAccum.get(n.domain) ?? { sumX: 0, sumY: 0, count: 0 };
    acc.sumX += n.x;
    acc.sumY += n.y;
    acc.count += 1;
    domainAccum.set(n.domain, acc);
  }

  const domainLabels: MapLayoutDomainLabel[] = DOMAIN_VALUES.flatMap((domain) => {
    const acc = domainAccum.get(domain);
    if (!acc || acc.count === 0) return [];
    return [
      {
        domain,
        x: round1(acc.sumX / acc.count),
        y: round1(acc.sumY / acc.count),
      },
    ];
  });

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    if (n.x - n.r < minX) minX = n.x - n.r;
    if (n.y - n.r < minY) minY = n.y - n.r;
    if (n.x + n.r > maxX) maxX = n.x + n.r;
    if (n.y + n.r > maxY) maxY = n.y + n.r;
  }

  const pad = 90;
  const viewBox: [number, number, number, number] =
    nodes.length > 0
      ? [round1(minX - pad), round1(minY - pad), round1(maxX - minX + pad * 2), round1(maxY - minY + pad * 2)]
      : [-500, -500, 1000, 1000];

  return {
    schemaVersion: 1,
    viewBox,
    nodes,
    edges: rawEdges,
    domainLabels,
  };
}

export function writeMapLayoutFile(conceptsInput?: LoadedConcept[]): MapLayout {
  const layout = computeMapLayout(conceptsInput);
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'map-layout.json'), JSON.stringify(layout, null, 2) + '\n');
  return layout;
}

async function main(): Promise<void> {
  const layout = writeMapLayoutFile();
  console.log(
    `✅ Generated public/map-layout.json (${layout.nodes.length} nodes, ${layout.edges.length} edges, ${layout.domainLabels.length} domains).`,
  );
}

const currentFile =
  typeof __filename !== 'undefined' ? __filename : fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile)) {
  main().catch((err) => {
    console.error('Failed to build map layout:', err);
    process.exit(1);
  });
}
