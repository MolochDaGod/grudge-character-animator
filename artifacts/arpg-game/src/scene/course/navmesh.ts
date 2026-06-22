// ── AI navmesh grid (pure, GPU-free, headless-testable) ──────────────────────
//
// A simple walkable-grid navmesh derived by sampling the collision world from
// above on a uniform XZ grid. `buildNavGrid` takes a SAMPLER callback (so it has
// no THREE/raycast dependency and is fully unit-testable); the real callback in
// Course.tsx casts a downward ray per cell against the loaded course BVH.
//
// A cell is walkable when it has solid ground beneath it AND enough headroom for
// the character. A flood fill from the largest seed keeps only the connected
// component reachable by ≤ maxStep height changes between neighbours, dropping
// floating rooftop slabs / isolated pockets the AI could never reach on foot.

export interface NavSample {
  /** Ground height under the cell, or null if the ray hit nothing (void). */
  groundY: number | null;
  /** Vertical clearance above the ground (Infinity if open sky). */
  headroom: number;
}

export type NavSampler = (x: number, z: number) => NavSample;

export interface NavGridOptions {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Cell edge length in world units. */
  cell: number;
  sample: NavSampler;
  /** Minimum headroom (character height) for a cell to be walkable. */
  minHeadroom?: number;
  /** Max height difference between neighbours to count as connected. */
  maxStep?: number;
}

export interface NavGrid {
  cols: number;
  rows: number;
  cell: number;
  originX: number;
  originZ: number;
  /** 1 = walkable, 0 = blocked. Length cols*rows, row-major (z outer, x inner). */
  walkable: Uint8Array;
  /** Ground height per cell (NaN where no ground). */
  height: Float32Array;
  walkableCount: number;
}

const DEFAULT_HEADROOM = 1.7;
const DEFAULT_MAX_STEP = 0.6;

export function cellCenterX(grid: NavGrid, col: number): number {
  return grid.originX + (col + 0.5) * grid.cell;
}

export function cellCenterZ(grid: NavGrid, row: number): number {
  return grid.originZ + (row + 0.5) * grid.cell;
}

export function cellIndex(grid: NavGrid, col: number, row: number): number {
  return row * grid.cols + col;
}

/** Build a walkable navmesh grid from a sampler. Pure given the sampler. */
export function buildNavGrid(opts: NavGridOptions): NavGrid {
  const minHeadroom = opts.minHeadroom ?? DEFAULT_HEADROOM;
  const maxStep = opts.maxStep ?? DEFAULT_MAX_STEP;
  const cell = Math.max(1e-3, opts.cell);
  const cols = Math.max(1, Math.ceil((opts.maxX - opts.minX) / cell));
  const rows = Math.max(1, Math.ceil((opts.maxZ - opts.minZ) / cell));

  const walkable = new Uint8Array(cols * rows);
  const height = new Float32Array(cols * rows);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = opts.minX + (c + 0.5) * cell;
      const z = opts.minZ + (r + 0.5) * cell;
      const s = opts.sample(x, z);
      const idx = r * cols + c;
      if (s.groundY != null && s.headroom >= minHeadroom) {
        walkable[idx] = 1;
        height[idx] = s.groundY;
      } else {
        walkable[idx] = 0;
        height[idx] = Number.NaN;
      }
    }
  }

  // Keep only the largest connected component (4-neighbour, step-limited).
  pruneToLargestComponent(walkable, height, cols, rows, maxStep);

  let count = 0;
  for (let i = 0; i < walkable.length; i++) if (walkable[i]) count++;

  return {
    cols,
    rows,
    cell,
    originX: opts.minX,
    originZ: opts.minZ,
    walkable,
    height,
    walkableCount: count,
  };
}

function pruneToLargestComponent(
  walkable: Uint8Array,
  height: Float32Array,
  cols: number,
  rows: number,
  maxStep: number,
): void {
  const labels = new Int32Array(cols * rows).fill(-1);
  const sizes: number[] = [];
  const stack: number[] = [];

  for (let start = 0; start < walkable.length; start++) {
    if (!walkable[start] || labels[start] >= 0) continue;
    const label = sizes.length;
    let size = 0;
    stack.length = 0;
    stack.push(start);
    labels[start] = label;
    while (stack.length) {
      const idx = stack.pop() as number;
      size++;
      const c = idx % cols;
      const r = (idx - c) / cols;
      const h = height[idx];
      const tryNeighbour = (nc: number, nr: number): void => {
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) return;
        const ni = nr * cols + nc;
        if (!walkable[ni] || labels[ni] >= 0) return;
        if (Math.abs(height[ni] - h) > maxStep) return;
        labels[ni] = label;
        stack.push(ni);
      };
      tryNeighbour(c - 1, r);
      tryNeighbour(c + 1, r);
      tryNeighbour(c, r - 1);
      tryNeighbour(c, r + 1);
    }
    sizes.push(size);
  }

  if (sizes.length <= 1) return;
  let best = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[best]) best = i;
  for (let i = 0; i < walkable.length; i++) {
    if (walkable[i] && labels[i] !== best) {
      walkable[i] = 0;
      height[i] = Number.NaN;
    }
  }
}
