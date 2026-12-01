import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import type { HomeChangelogEntry } from '@/components/home/HomeChangelog';
import type { HomeConceptSummary, HomeDomainCount } from '@/components/home/HomeConcepts';
import type { HomePieceSummary } from '@/components/home/HomeFeaturedPiece';
import type { HomeSymptomRow } from '@/components/home/HomeSymptoms';
import type { SymptomSearchQuickChip } from '@/components/home/SymptomSearch';
import { getAllAutopsies, getAllConcepts, getLearningPaths } from '@/lib/content-loader';
import { PIECE_COLORS, type PieceColor } from '@/lib/design/piece-colors';
import { getSnapshotsForExperiment } from '@/lib/design/schematics-loader';
import { CONTENT_DIR } from '@/lib/paths';
import { DOMAIN_VALUES, type LearningPath } from '@/lib/schemas';
import { buildSearchIndex } from '@/lib/search-index';
import type { SearchItem } from '@/lib/search';
import { getAllSymptoms } from '@/lib/symptoms/loader';

export interface HomePageData {
  quickChips: SymptomSearchQuickChip[];
  fallbackSearchItems: SearchItem[];
  featuredPiece: HomePieceSummary | null;
  pieces: HomePieceSummary[];
  symptoms: HomeSymptomRow[];
  paths: LearningPath[];
  domainCounts: HomeDomainCount[];
  latestConcepts: HomeConceptSummary[];
  changelog: HomeChangelogEntry[];
}

function isPieceColor(value: unknown): value is PieceColor {
  return typeof value === 'string' && (PIECE_COLORS as readonly string[]).includes(value);
}

function loadProvenDeepDives(): Array<HomePieceSummary & { sortDate: string; issueNumber: number }> {
  const dir = path.join(CONTENT_DIR, 'deep-dives');
  if (!fs.existsSync(dir)) return [];

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .sort();

  const out: Array<HomePieceSummary & { sortDate: string; issueNumber: number }> = [];
  for (const file of files) {
    try {
      const parsed = matter(fs.readFileSync(path.join(dir, file), 'utf-8'));
      const data = parsed.data as Record<string, unknown>;
      if (data.proof_status !== 'proven') continue;
      const id = typeof data.id === 'string' ? data.id : file.replace(/\.mdx?$/, '');
      const title = typeof data.title === 'string' ? data.title : id;
      const dek =
        typeof data.dek === 'string'
          ? data.dek
          : typeof data.summary === 'string'
            ? data.summary
            : '';
      const issueNumber = typeof data.issue_number === 'number' ? data.issue_number : 1;
      const numStr = `#${String(issueNumber).padStart(2, '0')}`;
      const pieceColor = isPieceColor(data.piece_color) ? data.piece_color : 'cobalt';
      const expId = typeof data.experiment_id === 'string' ? data.experiment_id : null;
      const schematic = expId ? (getSnapshotsForExperiment(expId)[0] ?? null) : null;
      const sortDate =
        typeof data.published_at === 'string'
          ? data.published_at
          : typeof data.last_verified_at === 'string'
            ? data.last_verified_at
            : '';

      out.push({
        kind: 'deep-dive',
        id,
        href: `/deep-dives/${id}/`,
        number: numStr,
        kicker: 'DEEP DIVE',
        label: 'DEEP DIVE',
        title,
        dek,
        pieceColor,
        schematic,
        sortDate,
        issueNumber,
      });
    } catch {
      // Ignore malformed deep-dive files here.
    }
  }

  return out.sort((a, b) => b.issueNumber - a.issueNumber || b.sortDate.localeCompare(a.sortDate));
}

function loadRecentChangelogEntries(limit = 3): HomeChangelogEntry[] {
  const dir = path.join(CONTENT_DIR, 'changelog');
  if (!fs.existsSync(dir)) return [];

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .sort()
    .reverse();

  const entries: HomeChangelogEntry[] = [];
  for (const file of files) {
    if (entries.length >= limit) break;
    try {
      const parsed = matter(fs.readFileSync(path.join(dir, file), 'utf-8'));
      const data = parsed.data as Record<string, unknown>;
      const id = typeof data.id === 'string' ? data.id : file.replace(/\.mdx?$/, '');
      const title = typeof data.title === 'string' ? data.title : id;
      const date =
        typeof data.date === 'string'
          ? data.date
          : typeof data.published_at === 'string'
            ? data.published_at
            : '';
      const summary = typeof data.summary === 'string' ? data.summary : '';
      entries.push({ id, title, date, summary, href: `/changelog/${id}/` });
    } catch {
      // Ignore malformed changelog files.
    }
  }
  return entries;
}

export function buildHomePageData(): HomePageData {
  const allConcepts = getAllConcepts();
  const allAutopsies = getAllAutopsies();
  const allSymptoms = getAllSymptoms();
  const paths = getLearningPaths();

  const provenConcepts = allConcepts.filter((c) => c.frontmatter.proof_status === 'proven');
  const displayConcepts = provenConcepts.length > 0 ? provenConcepts : allConcepts;

  const deepDives = loadProvenDeepDives();
  const sortedAutopsies = allAutopsies
    .slice()
    .sort((a, b) => b.frontmatter.case_number - a.frontmatter.case_number);

  const autopsyPieces: HomePieceSummary[] = sortedAutopsies.map((a) => {
    const numStr = `#${String(a.frontmatter.case_number).padStart(2, '0')}`;
    const expId = a.frontmatter.lab_id ?? a.frontmatter.id;
    const schematic = getSnapshotsForExperiment(expId)[0] ?? null;
    return {
      kind: 'autopsy',
      id: a.frontmatter.id,
      href: `/autopsies/${a.frontmatter.id}/`,
      number: numStr,
      kicker: 'CASE',
      label: `AUTOPSY ${numStr}`,
      title: a.frontmatter.title,
      dek: a.frontmatter.symptom,
      pieceColor: a.frontmatter.piece_color,
      schematic,
    };
  });

  const featuredPiece: HomePieceSummary | null = deepDives[0] ?? autopsyPieces[0] ?? null;
  const pieces: HomePieceSummary[] = [...deepDives, ...autopsyPieces].slice(0, 9);

  const symptoms: HomeSymptomRow[] = allSymptoms.slice(0, 6).map((s) => ({
    id: s.frontmatter.id,
    title: s.frontmatter.title,
    href: `/symptoms/${s.frontmatter.id}/`,
  }));

  const quickChips: SymptomSearchQuickChip[] = allSymptoms.slice(0, 3).map((s) => ({
    id: s.frontmatter.id,
    label: s.frontmatter.title,
    href: `/symptoms/${s.frontmatter.id}/`,
  }));

  const fallbackSearchItems = buildSearchIndex({
    conceptsInput: allConcepts,
    autopsiesInput: [],
    symptomsInput: allSymptoms,
    vsPairsInput: [],
  }).filter((item) => item.kind === 'symptom' || item.kind === 'concept');

  const domainCounts: HomeDomainCount[] = DOMAIN_VALUES.map((domain) => ({
    domain,
    count: provenConcepts.filter((c) => c.frontmatter.domain === domain).length,
  }));

  const latestConcepts: HomeConceptSummary[] = displayConcepts
    .slice()
    .sort((a, b) => b.frontmatter.last_verified_at.localeCompare(a.frontmatter.last_verified_at))
    .slice(0, 6)
    .map((c) => ({
      id: c.frontmatter.id,
      title: c.frontmatter.title,
      domain: c.frontmatter.domain,
      tldr: c.frontmatter.summary_tldr,
    }));

  const changelog = loadRecentChangelogEntries(3);

  return {
    quickChips,
    fallbackSearchItems,
    featuredPiece,
    pieces,
    symptoms,
    paths,
    domainCounts,
    latestConcepts,
    changelog,
  };
}
