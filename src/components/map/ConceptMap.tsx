'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button/Button';
import { Dialog } from '@/components/ui/Dialog/Dialog';
import { MetaBlock, type MetaBlockRow } from '@/components/ui/MetaBlock/MetaBlock';
import type { MapConceptMeta, MapLayout, MapLayoutNode } from '@/lib/map-layout-types';
import { getExploredConcepts, subscribeProgress } from '@/lib/progress';
import { DOMAIN_VALUES, type Domain } from '@/lib/domain-constants';
import { formatDomainLabel } from '@/lib/ui-strings';
import './ConceptMap.css';

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 3;
const LABEL_ZOOM_THRESHOLD = 1.6;

const EMPTY_EXPLORED: string[] = [];
let cachedExplored: string[] = EMPTY_EXPLORED;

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
  return EMPTY_EXPLORED;
}

function subscribeMobile(cb: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia('(max-width: 47.99rem)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function getClientIsMobile(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(max-width: 47.99rem)').matches;
}

function getServerIsMobile(): boolean {
  return false;
}

export interface ConceptMapProps {
  conceptMeta: Record<string, MapConceptMeta>;
  lastRunLabel: string | null;
}

export function ConceptMap({ conceptMeta, lastRunLabel }: ConceptMapProps) {
  const uid = useId().replace(/:/g, '');
  const findInputId = `map-find-${uid}`;
  const findListId = `map-find-list-${uid}`;
  const sheetTitleId = `map-sheet-title-${uid}`;

  const [layout, setLayout] = useState<MapLayout | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hiddenDomains, setHiddenDomains] = useState<Set<Domain>>(() => new Set());
  const [showAllLabels, setShowAllLabels] = useState(false);

  const [findQuery, setFindQuery] = useState('');
  const [findOpen, setFindOpen] = useState(false);
  const [findActiveIdx, setFindActiveIdx] = useState(0);

  const explored = useSyncExternalStore(subscribeProgress, getClientExplored, getServerExplored);
  const exploredSet = useMemo(() => new Set(explored), [explored]);
  const isMobile = useSyncExternalStore(subscribeMobile, getClientIsMobile, getServerIsMobile);

  const svgRef = useRef<SVGSVGElement>(null);
  const viewportGroupRef = useRef<SVGGElement>(null);
  const transformRef = useRef({ x: 0, y: 0, k: 1 });
  const dragRef = useRef<{ active: boolean; pointerId: number; startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/map-layout.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<MapLayout>;
      })
      .then((data) => {
        if (!cancelled) setLayout(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError('Unable to load concept map layout.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyTransform = useCallback((next: { x: number; y: number; k: number }) => {
    const clampedK = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next.k));
    transformRef.current = { x: next.x, y: next.y, k: clampedK };
    if (viewportGroupRef.current) {
      viewportGroupRef.current.setAttribute(
        'transform',
        `translate(${next.x.toFixed(1)} ${next.y.toFixed(1)}) scale(${clampedK.toFixed(3)})`,
      );
    }
    const shouldShowAll = clampedK >= LABEL_ZOOM_THRESHOLD;
    setShowAllLabels((prev) => (prev === shouldShowAll ? prev : shouldShowAll));
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
      const cur = transformRef.current;
      applyTransform({ x: cur.x, y: cur.y, k: cur.k * factor });
    },
    [applyTransform],
  );

  const resetView = useCallback(() => {
    applyTransform({ x: 0, y: 0, k: 1 });
  }, [applyTransform]);

  const centerOnNode = useCallback(
    (node: MapLayoutNode) => {
      if (!layout) return;
      const [vx, vy, vw, vh] = layout.viewBox;
      const cx = vx + vw / 2;
      const cy = vy + vh / 2;
      const k = 1.7;
      applyTransform({
        x: cx - node.x * k,
        y: cy - node.y * k,
        k,
      });
    },
    [layout, applyTransform],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, MapLayoutNode>();
    if (layout) {
      for (const n of layout.nodes) map.set(n.id, n);
    }
    return map;
  }, [layout]);

  const neighborsById = useMemo(() => {
    const map = new Map<string, Set<string>>();
    if (layout) {
      for (const e of layout.edges) {
        if (!map.has(e.source)) map.set(e.source, new Set());
        if (!map.has(e.target)) map.set(e.target, new Set());
        map.get(e.source)!.add(e.target);
        map.get(e.target)!.add(e.source);
      }
    }
    return map;
  }, [layout]);

  const focusNodeId = hoveredId ?? selectedId;
  const focusNeighbors = useMemo(() => {
    if (!focusNodeId) return null;
    const set = new Set<string>([focusNodeId]);
    const adj = neighborsById.get(focusNodeId);
    if (adj) {
      for (const id of adj) set.add(id);
    }
    return set;
  }, [focusNodeId, neighborsById]);

  const findMatches = useMemo(() => {
    if (!layout) return [];
    const q = findQuery.trim().toLowerCase();
    if (!q) return [];
    return layout.nodes
      .filter((n) => n.title.toLowerCase().includes(q) || n.id.toLowerCase().includes(q))
      .slice(0, 8);
  }, [layout, findQuery]);

  const selectConcept = useCallback(
    (node: MapLayoutNode) => {
      setSelectedId(node.id);
      setFindOpen(false);
      setFindQuery(node.title);
      centerOnNode(node);
    },
    [centerOnNode],
  );

  const toggleDomain = (domain: Domain) => {
    setHiddenDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomBy(factor);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-map-node]')) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: transformRef.current.x,
      origY: transformRef.current.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active || drag.pointerId !== e.pointerId) return;
    const svg = svgRef.current;
    if (!svg || !layout) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = layout.viewBox[2] / Math.max(1, rect.width);
    const scaleY = layout.viewBox[3] / Math.max(1, rect.height);
    const dx = (e.clientX - drag.startX) * scaleX;
    const dy = (e.clientY - drag.startY) * scaleY;
    applyTransform({
      x: drag.origX + dx,
      y: drag.origY + dy,
      k: transformRef.current.k,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const selectedNode = selectedId ? (nodeById.get(selectedId) ?? null) : null;
  const selectedMeta = selectedId ? (conceptMeta[selectedId] ?? null) : null;
  const connectedNodes = useMemo(() => {
    if (!selectedId) return [];
    const adj = neighborsById.get(selectedId);
    if (!adj) return [];
    return Array.from(adj)
      .map((id) => nodeById.get(id))
      .filter((n): n is MapLayoutNode => Boolean(n))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [selectedId, neighborsById, nodeById]);

  const panelContent = selectedNode ? (
    <div className="map-panel-inner" data-testid="map-detail-panel">
      <div className="map-panel-head">
        <h2 id={sheetTitleId} className="map-panel-title">
          {selectedNode.title}
        </h2>
        {!isMobile ? (
          <button
            type="button"
            className="map-panel-close caps"
            onClick={() => setSelectedId(null)}
            aria-label="Close concept panel"
          >
            Close
          </button>
        ) : null}
      </div>

      <MetaBlock
        rows={[
          { key: 'Domain', value: formatDomainLabel(selectedNode.domain) },
          ...(selectedMeta && selectedMeta.claimCount > 0
            ? [{ key: 'Claims', value: `${selectedMeta.claimCount}` }]
            : []),
          ...(lastRunLabel ? [{ key: 'Last run', value: lastRunLabel }] : []),
        ] as MetaBlockRow[]}
      />

      {selectedMeta?.tldr ? <p className="map-panel-tldr">{selectedMeta.tldr}</p> : null}

      {connectedNodes.length > 0 ? (
        <div className="map-panel-connections">
          <h3 className="caps map-panel-subhead">Connects to</h3>
          <ul role="list" className="ruled-list map-panel-conn-list">
            {connectedNodes.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className="map-panel-conn-btn meta"
                  onClick={() => selectConcept(n)}
                >
                  {n.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="map-panel-actions">
        <Button variant="primary" href={`/concepts/${selectedNode.id}/`}>
          Open concept
        </Button>
      </div>
    </div>
  ) : null;

  const nodeCount = layout?.nodes.length ?? 0;

  return (
    <div className="map-shell">
      <div className="map-toolbar">
        <div className="map-find">
          <label htmlFor={findInputId} className="caps map-find-label">
            Find a concept
          </label>
          <div className="map-find-combo">
            <input
              id={findInputId}
              type="search"
              role="combobox"
              aria-expanded={findOpen && findMatches.length > 0}
              aria-controls={findListId}
              aria-autocomplete="list"
              className="map-find-input meta"
              placeholder="Search node…"
              value={findQuery}
              onFocus={() => setFindOpen(true)}
              onChange={(e) => {
                setFindQuery(e.target.value);
                setFindOpen(true);
                setFindActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && findMatches.length > 0) {
                  e.preventDefault();
                  setFindActiveIdx((i) => (i + 1) % findMatches.length);
                } else if (e.key === 'ArrowUp' && findMatches.length > 0) {
                  e.preventDefault();
                  setFindActiveIdx((i) => (i <= 0 ? findMatches.length - 1 : i - 1));
                } else if (e.key === 'Enter' && findMatches[findActiveIdx]) {
                  e.preventDefault();
                  selectConcept(findMatches[findActiveIdx]);
                } else if (e.key === 'Escape') {
                  setFindOpen(false);
                }
              }}
            />

            {findOpen && findMatches.length > 0 ? (
              <ul id={findListId} role="listbox" className="map-find-list">
                {findMatches.map((node, idx) => (
                  <li key={node.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={idx === findActiveIdx}
                      className="map-find-option meta"
                      data-selected={idx === findActiveIdx ? 'true' : 'false'}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectConcept(node);
                      }}
                    >
                      <span>{node.title}</span>
                      <span className="caps map-find-domain">{formatDomainLabel(node.domain)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="map-toolbar-right">
          <div className="map-zoom-controls" role="group" aria-label="Zoom controls">
            <button type="button" className="map-zoom-btn meta" onClick={() => zoomBy(1.25)} aria-label="Zoom in">
              +
            </button>
            <button type="button" className="map-zoom-btn meta" onClick={() => zoomBy(0.8)} aria-label="Zoom out">
              −
            </button>
            <button type="button" className="map-zoom-btn caps" onClick={resetView}>
              Reset
            </button>
          </div>
          <a href="/concepts/" className="caps map-list-link">
            List view
          </a>
        </div>
      </div>

      <div className="map-legend" role="group" aria-label="Toggle domains">
        {DOMAIN_VALUES.map((domain) => {
          const visible = !hiddenDomains.has(domain);
          return (
            <button
              key={domain}
              type="button"
              className="map-legend-btn caps"
              aria-pressed={visible}
              data-visible={visible ? 'true' : 'false'}
              onClick={() => toggleDomain(domain)}
            >
              {formatDomainLabel(domain)}
            </button>
          );
        })}
      </div>

      <div className="map-stage-row">
        <div className="map-canvas-wrap">
          {loadError ? (
            <p role="alert" className="meta map-status">
              {loadError}
            </p>
          ) : !layout ? (
            <p role="status" className="meta map-status">
              Loading concept map…
            </p>
          ) : (
            <svg
              ref={svgRef}
              className="map-svg"
              viewBox={layout.viewBox.join(' ')}
              role="img"
              aria-label={`Map of ${nodeCount} concepts in ${DOMAIN_VALUES.length} domains`}
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <g ref={viewportGroupRef}>
                <g className="map-edges">
                  {layout.edges.map((edge, idx) => {
                    const src = nodeById.get(edge.source);
                    const tgt = nodeById.get(edge.target);
                    if (!src || !tgt) return null;
                    if (hiddenDomains.has(src.domain) || hiddenDomains.has(tgt.domain)) return null;
                    const dimmed =
                      focusNeighbors !== null &&
                      !(focusNeighbors.has(edge.source) && focusNeighbors.has(edge.target));
                    return (
                      <line
                        key={`${edge.source}-${edge.target}-${idx}`}
                        x1={src.x}
                        y1={src.y}
                        x2={tgt.x}
                        y2={tgt.y}
                        className="map-edge"
                        data-dimmed={dimmed ? 'true' : 'false'}
                      />
                    );
                  })}
                </g>

                <g className="map-domain-labels">
                  {layout.domainLabels.map((dl) => {
                    if (hiddenDomains.has(dl.domain)) return null;
                    return (
                      <text
                        key={dl.domain}
                        x={dl.x}
                        y={dl.y}
                        textAnchor="middle"
                        className="map-domain-label"
                      >
                        {formatDomainLabel(dl.domain)}
                      </text>
                    );
                  })}
                </g>

                <g className="map-nodes">
                  {layout.nodes.map((node) => {
                    if (hiddenDomains.has(node.domain)) return null;
                    const dimmed = focusNeighbors !== null && !focusNeighbors.has(node.id);
                    const isExplored = exploredSet.has(node.id);
                    const isSelected = selectedId === node.id;
                    const showLabel = showAllLabels || node.inDegree >= 4 || isSelected || hoveredId === node.id;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x} ${node.y})`}
                        className="map-node"
                        data-map-node={node.id}
                        data-dimmed={dimmed ? 'true' : 'false'}
                        data-explored={isExplored ? 'true' : 'false'}
                        data-selected={isSelected ? 'true' : 'false'}
                        onMouseEnter={() => setHoveredId(node.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={() => setSelectedId(node.id)}
                      >
                        <circle r={node.r} className="map-node-circle" />
                        {showLabel ? (
                          <text y={node.r + 12} textAnchor="middle" className="map-node-label">
                            {node.title}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                </g>
              </g>
            </svg>
          )}
        </div>

        {!isMobile && panelContent ? (
          <aside className="map-side-panel" aria-label="Concept details">
            {panelContent}
          </aside>
        ) : null}
      </div>

      {isMobile ? (
        <Dialog
          open={Boolean(selectedNode)}
          onClose={() => setSelectedId(null)}
          labelledBy={sheetTitleId}
          className="map-sheet-dialog"
        >
          {panelContent}
        </Dialog>
      ) : null}
    </div>
  );
}
