export interface LabelInput {
  id: string;
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
  priority: number; // higher priority stays closer to true anchor
  pinned?: boolean;
}

export interface LabelPlaced {
  id: string;
  anchorX: number;
  anchorY: number;
  x: number; // resolved center X
  y: number; // resolved center Y
  width: number;
  height: number;
  displaced: boolean; // true if hypot(x - anchorX, y - anchorY) > 12
}

export interface ViewportBounds {
  width: number;
  height: number;
  topPad: number;
  bottomPad: number;
  leftPad: number;
  rightPad: number;
}

export interface RadialItemInput {
  id: string;
  width: number;
  height: number;
}

export interface RadialItemPlaced {
  id: string;
  x: number; // center X
  y: number; // center Y
  width: number;
  height: number;
  angle: number;
}

const DEG_TO_RAD = Math.PI / 180;
const RADIAL_HUB_ID = '__radial_center_hub__';
const RADIAL_HUB_WIDTH = 144;
const RADIAL_HUB_HEIGHT = 48;
const DISPLACED_THRESHOLD = 12;
const SPRING_PULL = 0.05;
const EPS = 0.01;

/**
 * Deterministic 32-bit FNV-1a hash used for stable, jitter-free tie breaking.
 */
function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function clampToBounds(
  value: number,
  halfSize: number,
  minPad: number,
  maxPad: number,
  totalSize: number,
): number {
  const minVal = minPad + halfSize;
  const maxVal = totalSize - maxPad - halfSize;
  if (minVal >= maxVal) {
    return (minVal + maxVal) / 2;
  }
  return Math.min(maxVal, Math.max(minVal, value));
}

export function isPointVisibleOnGlobe(
  lat: number,
  lng: number,
  povLat: number,
  povLng: number,
  minDot = 0.14,
): boolean {
  const lat1 = lat * DEG_TO_RAD;
  const lat2 = povLat * DEG_TO_RAD;
  const dLng = (lng - povLng) * DEG_TO_RAD;
  const dot =
    Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLng) +
    Math.sin(lat1) * Math.sin(lat2);
  return dot > minDot;
}

interface WorkingNode {
  index: number;
  id: string;
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  priority: number;
  pinned: boolean;
  hash: number;
}

function clampNode(node: WorkingNode, bounds: ViewportBounds): void {
  if (node.pinned) {
    return;
  }
  node.x = clampToBounds(
    node.x,
    node.width / 2,
    bounds.leftPad,
    bounds.rightPad,
    bounds.width,
  );
  node.y = clampToBounds(
    node.y,
    node.height / 2,
    bounds.topPad,
    bounds.bottomPad,
    bounds.height,
  );
}

function overlapsPair(
  a: WorkingNode,
  b: WorkingNode,
  padX: number,
  padY: number,
): boolean {
  const reqW = (a.width + b.width) / 2 + padX;
  const reqH = (a.height + b.height) / 2 + padY;
  return Math.abs(b.x - a.x) < reqW - 0.5 && Math.abs(b.y - a.y) < reqH - 0.5;
}

function escapePinnedOverlap(
  fixed: WorkingNode,
  movable: WorkingNode,
  allNodes: WorkingNode[],
  padX: number,
  padY: number,
  bounds: ViewportBounds,
): boolean {
  if (!overlapsPair(fixed, movable, padX, padY)) {
    return false;
  }

  const reqW = (fixed.width + movable.width) / 2 + padX + EPS;
  const reqH = (fixed.height + movable.height) / 2 + padY + EPS;

  const rawCandidates: Array<[number, number]> = [
    [fixed.x - reqW, movable.y],
    [fixed.x + reqW, movable.y],
    [movable.x, fixed.y - reqH],
    [movable.x, fixed.y + reqH],
    [fixed.x - reqW, fixed.y],
    [fixed.x + reqW, fixed.y],
    [fixed.x, fixed.y - reqH],
    [fixed.x, fixed.y + reqH],
    [fixed.x - reqW, fixed.y - reqH],
    [fixed.x + reqW, fixed.y - reqH],
    [fixed.x - reqW, fixed.y + reqH],
    [fixed.x + reqW, fixed.y + reqH],
  ];

  let bestX: number | null = null;
  let bestY: number | null = null;
  let bestScore = Infinity;

  for (const [rx, ry] of rawCandidates) {
    const cx = clampToBounds(
      rx,
      movable.width / 2,
      bounds.leftPad,
      bounds.rightPad,
      bounds.width,
    );
    const cy = clampToBounds(
      ry,
      movable.height / 2,
      bounds.topPad,
      bounds.bottomPad,
      bounds.height,
    );

    const clearX = Math.abs(cx - fixed.x) >= (fixed.width + movable.width) / 2 + padX - 0.5;
    const clearY = Math.abs(cy - fixed.y) >= (fixed.height + movable.height) / 2 + padY - 0.5;
    if (!clearX && !clearY) {
      continue;
    }

    let peerPenalty = 0;
    for (let k = 0; k < allNodes.length; k++) {
      const other = allNodes[k];
      if (other === movable || other === fixed) continue;
      const oReqW = (other.width + movable.width) / 2 + padX;
      const oReqH = (other.height + movable.height) / 2 + padY;
      const ox = oReqW - Math.abs(cx - other.x);
      const oy = oReqH - Math.abs(cy - other.y);
      if (ox > 0 && oy > 0) {
        peerPenalty += 500 + ox * oy;
      }
    }

    const score = Math.hypot(cx - movable.anchorX, cy - movable.anchorY) + peerPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestX = cx;
      bestY = cy;
    }
  }

  if (bestX !== null && bestY !== null) {
    movable.x = bestX;
    movable.y = bestY;
    return true;
  }
  return false;
}

function getMoveWeights(a: WorkingNode, b: WorkingNode): [number, number] {
  if (a.pinned && b.pinned) {
    return [0, 0];
  }
  if (a.pinned) {
    return [0, 1];
  }
  if (b.pinned) {
    return [1, 0];
  }
  const pa = Math.max(0.5, a.priority);
  const pb = Math.max(0.5, b.priority);
  const total = pa + pb;
  // Higher priority moves less
  return [pb / total, pa / total];
}

export function resolveLabelCollisions(
  items: LabelInput[],
  bounds: ViewportBounds,
  options?: { padX?: number; padY?: number; iterations?: number },
): LabelPlaced[] {
  if (items.length === 0) {
    return [];
  }

  const padX = options?.padX ?? 8;
  const padY = options?.padY ?? 6;
  const iterations = Math.max(1, options?.iterations ?? 22);
  const springCutoff = Math.floor(iterations * 0.65);

  const nodes: WorkingNode[] = items.map((item, index) => ({
    index,
    id: item.id,
    anchorX: item.anchorX,
    anchorY: item.anchorY,
    x: item.anchorX,
    y: item.anchorY,
    width: item.width,
    height: item.height,
    priority: item.priority,
    pinned: Boolean(item.pinned),
    hash: hashString(item.id),
  }));

  // Sort working copies by priority descending, breaking ties deterministically by hash
  nodes.sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }
    if (a.hash !== b.hash) {
      return a.hash - b.hash;
    }
    return a.id.localeCompare(b.id);
  });

  // Initial clamp for non-pinned items
  for (let i = 0; i < nodes.length; i++) {
    clampNode(nodes[i], bounds);
  }

  for (let iter = 0; iter < iterations; iter++) {
    const applySpring = iter < springCutoff;

    // Gentle spring pull toward anchor during early iterations only
    if (applySpring) {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node.pinned) {
          continue;
        }
        node.x += (node.anchorX - node.x) * SPRING_PULL;
        node.y += (node.anchorY - node.y) * SPRING_PULL;
        clampNode(node, bounds);
      }
    }

    let movedAny = false;

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (a.pinned && b.pinned) {
          continue;
        }

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reqW = (a.width + b.width) / 2 + padX;
        const reqH = (a.height + b.height) / 2 + padY;
        const overlapX = reqW - Math.abs(dx);
        const overlapY = reqH - Math.abs(dy);

        if (overlapX <= 0 || overlapY <= 0) {
          continue;
        }

        const [wa, wb] = getMoveWeights(a, b);
        const dist = Math.hypot(dx, dy);

        if (dist < EPS) {
          // Deterministic radial kick when centers coincide
          const angleSeed = ((a.hash ^ (b.hash * 31)) + i * 7 + j * 13) % 360;
          const angle = angleSeed * DEG_TO_RAD;
          const dirX = Math.cos(angle);
          const dirY = Math.sin(angle);
          // Scale push so box escapes along the chosen axis
          const tx = Math.abs(dirX) > EPS ? reqW / Math.abs(dirX) : Infinity;
          const ty = Math.abs(dirY) > EPS ? reqH / Math.abs(dirY) : Infinity;
          const pushMag = Math.min(tx, ty) + EPS;

          const pushX = dirX * pushMag;
          const pushY = dirY * pushMag;

          a.x -= pushX * wa;
          a.y -= pushY * wa;
          b.x += pushX * wb;
          b.y += pushY * wb;
          clampNode(a, bounds);
          clampNode(b, bounds);
          movedAny = true;
          continue;
        }

        if (overlapX < overlapY) {
          const sign = dx >= 0 ? 1 : -1;
          const sep = overlapX + EPS;

          const prevAx = a.x;
          const prevBx = b.x;
          a.x -= sign * sep * wa;
          b.x += sign * sep * wb;
          clampNode(a, bounds);
          clampNode(b, bounds);

          // If one node hit a viewport edge, transfer remaining push to the other
          const actualA = prevAx - a.x;
          const actualB = b.x - prevBx;
          const residual = sep - (actualA + actualB) * sign;
          if (residual > EPS) {
            if (!b.pinned && wa > 0) {
              b.x += sign * residual;
              clampNode(b, bounds);
            } else if (!a.pinned && wb > 0) {
              a.x -= sign * residual;
              clampNode(a, bounds);
            }
          }
        } else {
          const sign = dy >= 0 ? 1 : -1;
          const sep = overlapY + EPS;

          const prevAy = a.y;
          const prevBy = b.y;
          a.y -= sign * sep * wa;
          b.y += sign * sep * wb;
          clampNode(a, bounds);
          clampNode(b, bounds);

          // If one node hit a viewport edge, transfer remaining push to the other
          const actualA = prevAy - a.y;
          const actualB = b.y - prevBy;
          const residual = sep - (actualA + actualB) * sign;
          if (residual > EPS) {
            if (!b.pinned && wa > 0) {
              b.y += sign * residual;
              clampNode(b, bounds);
            } else if (!a.pinned && wb > 0) {
              a.y -= sign * residual;
              clampNode(a, bounds);
            }
          }
        }

        // If a non-pinned node was clamped back onto a pinned obstacle (e.g. near a viewport edge),
        // test alternate axes & sides around the pinned box so it cannot stay trapped overlapping it.
        if (a.pinned && !b.pinned) {
          escapePinnedOverlap(a, b, nodes, padX, padY, bounds);
        } else if (b.pinned && !a.pinned) {
          escapePinnedOverlap(b, a, nodes, padX, padY, bounds);
        }

        movedAny = true;
      }
    }

    if (!movedAny && !applySpring) {
      break;
    }
  }

  // Final safety pass: guarantee no movable item ends up overlapping a pinned center hub
  for (let i = 0; i < nodes.length; i++) {
    const fixed = nodes[i];
    if (!fixed.pinned) continue;
    for (let j = 0; j < nodes.length; j++) {
      const movable = nodes[j];
      if (movable.pinned) continue;
      escapePinnedOverlap(fixed, movable, nodes, padX, padY, bounds);
    }
  }

  // Return in original input order
  const result = new Array<LabelPlaced>(items.length);
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const displaced =
      Math.hypot(node.x - node.anchorX, node.y - node.anchorY) >
      DISPLACED_THRESHOLD;
    result[node.index] = {
      id: node.id,
      anchorX: node.anchorX,
      anchorY: node.anchorY,
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
      displaced,
    };
  }

  return result;
}

export function computeRadialSatellites(
  centerX: number,
  centerY: number,
  items: RadialItemInput[],
  bounds: ViewportBounds,
  options?: {
    baseRadius?: number;
    padX?: number;
    padY?: number;
    hubWidth?: number;
    hubHeight?: number;
  },
): RadialItemPlaced[] {
  if (items.length === 0) {
    return [];
  }

  const baseRadius = options?.baseRadius ?? 132;
  const padX = options?.padX ?? 8;
  const padY = options?.padY ?? 6;
  const hubWidth = options?.hubWidth ?? RADIAL_HUB_WIDTH;
  const hubHeight = options?.hubHeight ?? RADIAL_HUB_HEIGHT;
  const count = items.length;

  const dynamicRadius = baseRadius + Math.max(0, count - 6) * 16;
  const useAlternatingRings = count >= 8;

  // Bias starting angle gently toward open viewport space when center is near an edge
  const usableLeft = bounds.leftPad;
  const usableRight = bounds.width - bounds.rightPad;
  const usableTop = bounds.topPad;
  const usableBottom = bounds.height - bounds.bottomPad;
  const usableW = Math.max(1, usableRight - usableLeft);
  const usableH = Math.max(1, usableBottom - usableTop);
  const openX = (usableLeft + usableRight) / 2 - centerX;
  const openY = (usableTop + usableBottom) / 2 - centerY;
  const edgeBias = Math.hypot(openX / usableW, openY / usableH);
  const startAngle =
    edgeBias > 0.14 ? Math.atan2(openY, openX) : -Math.PI / 2;

  const labelInputs: LabelInput[] = [
    {
      id: RADIAL_HUB_ID,
      anchorX: centerX,
      anchorY: centerY,
      width: hubWidth,
      height: hubHeight,
      priority: 1_000_000,
      pinned: true,
    },
  ];

  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const item = items[i];
    const angle = startAngle + i * step;
    const ringFactor = useAlternatingRings ? (i % 2 === 0 ? 0.96 : 1.18) : 1;
    // Ensure initial ellipse clears the actual hub dimensions + satellite size + padding
    const minRx = hubWidth / 2 + item.width / 2 + padX + 12;
    const minRy = hubHeight / 2 + item.height / 2 + padY + 14;
    const rx = Math.max(dynamicRadius * ringFactor * 1.16, minRx);
    const ry = Math.max(dynamicRadius * ringFactor * 0.94, minRy);

    labelInputs.push({
      id: item.id,
      anchorX: centerX + Math.cos(angle) * rx,
      anchorY: centerY + Math.sin(angle) * ry,
      width: item.width,
      height: item.height,
      priority: 100 - i * 0.1,
      pinned: false,
    });
  }

  const placed = resolveLabelCollisions(labelInputs, bounds, {
    padX,
    padY,
    iterations: 48,
  });

  // Skip index 0 (the pinned radial center hub obstacle)
  const satellites: RadialItemPlaced[] = [];
  for (let i = 0; i < count; i++) {
    const p = placed[i + 1];
    satellites.push({
      id: p.id,
      x: p.x,
      y: p.y,
      width: p.width,
      height: p.height,
      angle: Math.atan2(p.y - centerY, p.x - centerX),
    });
  }

  return satellites;
}
