import type { Edge } from '../types/atlas';

/**
 * Only historically directed relations (lineage / influence) that are not
 * purely biomechanical comparisons should render directional arrows (→ / ← / 上游 / 下游).
 * Comparisons, name contrasts, venue overlaps, and terminology links are symmetric (↔).
 */
export function isDirectionalEdge(edge: Pick<Edge, 'kind' | 'evidenceLevel'>): boolean {
  if (edge.evidenceLevel === 'comparative_note') return false;
  return edge.kind === 'lineage' || edge.kind === 'influence';
}
