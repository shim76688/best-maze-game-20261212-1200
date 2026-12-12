// maze.js — carving the sunken chart and reasoning about its corridors.
// A maze is a grid of cells; each cell stores which of its four walls stand.

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

// Recursive-backtracker carving, then a light "braid" pass that knocks a few
// extra walls down so the chart has loops: a wrong turn becomes a detour you
// can sail out of, not always a dead stop.
export function carveMaze(cols, rows, rng, braidChance) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[cellIndex({ cols }, 0, rows - 1)] = 1;
  while (stack.length) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = here.x + d.dx, ny = here.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const nx = here.x + dir.dx, ny = here.y + dir.dy;
    walls[here.y * cols + here.x] &= ~dir.bit;
    walls[ny * cols + nx] &= ~dir.opposite;
    visited[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  const maze = { cols, rows, walls };
  let braided = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (rng.next() > braidChance) continue;
      const closed = DIRS.filter((d) => (walls[y * cols + x] & d.bit) && inBounds(maze, x + d.dx, y + d.dy));
      if (!closed.length) continue;
      const dir = rng.pick(closed);
      walls[y * cols + x] &= ~dir.bit;
      walls[(y + dir.dy) * cols + (x + dir.dx)] &= ~dir.opposite;
      braided++;
    }
  }
  maze.braided = braided;
  return maze;
}

export function openNeighbours(maze, x, y) {
  const out = [];
  const cell = maze.walls[y * maze.cols + x];
  for (const dir of DIRS) {
    if (cell & dir.bit) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first distances from one cell; `blockedEdge(a, b)` may veto a step
// (a locked brass gate, for instance). Unreached cells keep distance -1.
export function floodDistances(maze, start, blockedEdge) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    for (const step of openNeighbours(maze, here.x, here.y)) {
      const idx = cellIndex(maze, step.x, step.y);
      if (dist[idx] !== -1) continue;
      if (blockedEdge && blockedEdge(here, step)) continue;
      dist[idx] = dist[cellIndex(maze, here.x, here.y)] + 1;
      prev[idx] = cellIndex(maze, here.x, here.y);
      queue.push(step);
    }
  }
  return { dist, prev };
}

export function pathBetween(maze, start, goal, blockedEdge) {
  const { dist, prev } = floodDistances(maze, start, blockedEdge);
  const goalIdx = cellIndex(maze, goal.x, goal.y);
  if (dist[goalIdx] < 0) return null;
  const path = [];
  let idx = goalIdx;
  while (idx !== -1) {
    path.push({ x: idx % maze.cols, y: Math.floor(idx / maze.cols) });
    idx = prev[idx];
  }
  return path.reverse();
}

export function farthestCell(maze, start, blockedEdge) {
  const { dist } = floodDistances(maze, start, blockedEdge);
  let best = start, bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[y * maze.cols + x];
      if (d > bestDist) { bestDist = d; best = { x, y }; }
    }
  }
  return { cell: best, distance: bestDist, dist };
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (openNeighbours(maze, x, y).length === 1) out.push({ x, y });
    }
  }
  return out;
}

export function sameCell(a, b) { return a.x === b.x && a.y === b.y; }
export function edgeKey(a, b) {
  const ka = a.x + ',' + a.y, kb = b.x + ',' + b.y;
  return ka < kb ? ka + '|' + kb : kb + '|' + ka;
}
