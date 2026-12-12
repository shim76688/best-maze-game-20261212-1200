// game.js — the rules of the chart: where the gate, key, shards, whirlpools
// and sentinels sit, and what happens when the compass token meets them.
// No DOM in here; main.js owns screens, timing display and sound.

import { makeRng } from './rng.js';
import {
  carveMaze, deadEnds, edgeKey, farthestCell, floodDistances,
  openNeighbours, pathBetween, sameCell, DIRS,
} from './maze.js';
import { levelConfig } from './levels.js';

function keyOf(cell) { return cell.x + ',' + cell.y; }

export function revealAround(state, cell, radius) {
  for (let y = cell.y - radius; y <= cell.y + radius; y++) {
    for (let x = cell.x - radius; x <= cell.x + radius; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      if (Math.abs(x - cell.x) + Math.abs(y - cell.y) <= radius + 1) {
        state.explored.add(x + ',' + y);
      }
    }
  }
}

function gateBlocker(gates) {
  const closed = new Set(gates.filter((g) => !g.open).map((g) => edgeKey(g.a, g.b)));
  return (a, b) => closed.has(edgeKey(a, b));
}

// A gate only matters if its passage is a bridge: block it and the exit must
// become unreachable, otherwise the player just sails around it. We try a
// few carvings of the same seed until the chart has the bridges we need.
function carveWithGates(config, seed) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = makeRng(seed + attempt * 104729);
    const maze = carveMaze(config.cols, config.rows, rng, config.braidChance);
    const start = { x: 0, y: config.rows - 1 };
    const far = farthestCell(maze, start);
    const solution = pathBetween(maze, start, far.cell);
    const bridges = [];
    const totalCells = config.cols * config.rows;
    for (let i = 1; i < solution.length; i++) {
      const a = solution[i - 1], b = solution[i];
      const blocked = (p, q) => edgeKey(p, q) === edgeKey(a, b);
      const { dist } = floodDistances(maze, start, blocked);
      if (dist[far.cell.y * config.cols + far.cell.x] !== -1) continue;
      // The gate must split the chart into two real halves: a gate two steps
      // from harbour (or two steps from the exit) is no obstacle at all, and
      // its key would have nowhere interesting to hide.
      let reachable = 0;
      for (const d of dist) if (d >= 0) reachable++;
      const share = reachable / totalCells;
      if (share < 0.24 || share > 0.82) continue;
      bridges.push({ a, b, at: i / solution.length, share });
    }
    if (bridges.length >= config.gates) {
      const wanted = config.gates === 1 ? [0.58] : [0.34, 0.68];
      const gates = wanted.map((fraction) => {
        let best = bridges[0];
        for (const bridge of bridges) {
          if (Math.abs(bridge.at - fraction) < Math.abs(best.at - fraction)) best = bridge;
        }
        return { a: best.a, b: best.b, open: false };
      });
      if (new Set(gates.map((g) => edgeKey(g.a, g.b))).size === gates.length) {
        return { maze, start, exit: far.cell, parSteps: far.distance, solution, gates, rng };
      }
    }
  }
  // Fallback (practically unreachable): no gates rather than a broken chart.
  const rng = makeRng(seed);
  const maze = carveMaze(config.cols, config.rows, rng, 0);
  const start = { x: 0, y: config.rows - 1 };
  const far = farthestCell(maze, start);
  return {
    maze, start, exit: far.cell, parSteps: far.distance,
    solution: pathBetween(maze, start, far.cell), gates: [], rng,
  };
}

// Each key hides in the region you can reach before its gate: a detour into
// a dead end is the price of the way through.
function placeKeys(chart, rng) {
  const keys = [];
  const used = new Set([keyOf(chart.start), keyOf(chart.exit)]);
  chart.gates.forEach((gate, gateIndex) => {
    const stillClosed = chart.gates.slice(gateIndex);
    const { dist } = floodDistances(chart.maze, chart.start, gateBlocker(stillClosed));
    const ends = deadEnds(chart.maze).filter((cell) => {
      const d = dist[cell.y * chart.maze.cols + cell.x];
      return d >= 5 && !used.has(keyOf(cell));
    });
    const pool = ends.length ? ends : [{ x: 1, y: chart.maze.rows - 1 }];
    pool.sort((p, q) => dist[q.y * chart.maze.cols + q.x] - dist[p.y * chart.maze.cols + p.x]);
    const choice = pool[rng.intBelow(Math.min(4, pool.length))];
    keys.push({ x: choice.x, y: choice.y, taken: false });
    used.add(keyOf(choice));
  });
  return { keys, used };
}

function placeShards(chart, config, rng, used) {
  const shards = new Set();
  const ends = rng.shuffle(deadEnds(chart.maze));
  for (const cell of ends) {
    if (shards.size >= config.shards) break;
    if (used.has(keyOf(cell))) continue;
    shards.add(keyOf(cell));
    used.add(keyOf(cell));
  }
  return shards;
}

function placeWhirlpools(chart, config, rng, used) {
  const pools = new Set();
  const onSolution = new Set(chart.solution.map(keyOf));
  let guard = 0;
  while (pools.size < config.whirlpools && guard++ < 400) {
    const cell = {
      x: rng.intBelow(chart.maze.cols),
      y: rng.intBelow(chart.maze.rows),
    };
    const key = keyOf(cell);
    if (used.has(key) || pools.has(key)) continue;
    // Mostly off the true route: a shortcut through a swirl is a gamble,
    // never a tax you cannot avoid.
    if (onSolution.has(key) && rng.next() < 0.75) continue;
    if (Math.abs(cell.x - chart.start.x) + Math.abs(cell.y - chart.start.y) < 5) continue;
    pools.add(key);
  }
  return pools;
}

function placeSentinels(chart, config, rng) {
  const sentinels = [];
  const { dist } = floodDistances(chart.maze, chart.start);
  for (let i = 0; i < config.sentinels; i++) {
    let a = chart.exit, b = chart.start;
    for (let tries = 0; tries < 40; tries++) {
      const candA = { x: rng.intBelow(chart.maze.cols), y: rng.intBelow(chart.maze.rows) };
      const candB = { x: rng.intBelow(chart.maze.cols), y: rng.intBelow(chart.maze.rows) };
      const path = pathBetween(chart.maze, candA, candB, gateBlocker(chart.gates));
      if (path && path.length >= 7 && path.length <= 16 &&
          dist[candA.y * chart.maze.cols + candA.x] > 6) {
        a = candA; b = candB;
        sentinels.push({
          path, pos: rng.next() * (path.length - 1), dir: 1,
          speed: 1.35 + i * 0.22, phase: rng.next() * 6.28,
          x: a.x, y: a.y, px: a.x, py: a.y, facingX: 1,
        });
        break;
      }
    }
    void a; void b;
  }
  return sentinels;
}

export function setupChart(level, seed, carriedScore) {
  const config = levelConfig(level);
  const chart = carveWithGates(config, seed + level * 7919);
  // Par time follows the true route length of this carving, plus slack for
  // the key detour: beating par should feel earned, not impossible.
  config.parSeconds = Math.round(chart.parSteps * 1.05) + 25;
  const { keys, used } = placeKeys(chart, chart.rng);
  const shards = placeShards(chart, config, chart.rng, used);
  const whirlpools = placeWhirlpools(chart, config, chart.rng, used);
  const state = {
    level,
    seed,
    config,
    maze: chart.maze,
    start: chart.start,
    exit: chart.exit,
    parSteps: chart.parSteps,
    solution: chart.solution,
    gates: chart.gates,
    keys,
    keysHeld: 0,
    shards,
    shardTotal: shards.size,
    shardsGot: 0,
    whirlpools,
    sentinels: placeSentinels(chart, config, chart.rng),
    player: { x: chart.start.x, y: chart.start.y, px: chart.start.x, py: chart.start.y, facing: 'east' },
    explored: new Set(),
    steps: 0,
    score: carriedScore || 0,
    elapsed: 0,
    penaltySeconds: 0,
    sonarLeft: config.sonarCharges,
    ping: null,
    invulnerableUntil: 0,
    finished: false,
    message: '',
  };
  revealAround(state, state.player, 2);
  return state;
}

export function gateOnEdge(state, a, b) {
  const key = edgeKey(a, b);
  return state.gates.find((gate) => edgeKey(gate.a, gate.b) === key) || null;
}

export function blockedForPath(state) {
  return gateBlocker(state.gates);
}

// One step of the compass token. Returns an event name for sound/message:
// 'step' | 'bump' | 'locked' | 'gate' | 'key' | 'shard' | 'whirlpool' | 'exit'
export function attemptStep(state, dirName) {
  if (state.finished) return 'none';
  const dir = DIRS.find((d) => d.name === dirName);
  state.player.facing = dirName;
  const from = { x: state.player.x, y: state.player.y };
  const cell = state.maze.walls[from.y * state.maze.cols + from.x];
  if (cell & dir.bit) return 'bump';
  const to = { x: from.x + dir.dx, y: from.y + dir.dy };
  const gate = gateOnEdge(state, from, to);
  let event = 'step';
  if (gate && !gate.open) {
    if (state.keysHeld <= 0) return 'locked';
    state.keysHeld--;
    gate.open = true;
    state.score += 100;
    event = 'gate';
  }
  state.player.x = to.x;
  state.player.y = to.y;
  state.steps++;
  revealAround(state, to, 2);

  const key = state.keys.find((k) => !k.taken && sameCell(k, to));
  if (key) {
    key.taken = true;
    state.keysHeld++;
    state.score += 50;
    event = 'key';
  }
  if (state.shards.has(keyOf(to))) {
    state.shards.delete(keyOf(to));
    state.shardsGot++;
    state.score += 150;
    event = 'shard';
  }
  if (state.whirlpools.has(keyOf(to))) {
    state.whirlpools.delete(keyOf(to));
    state.penaltySeconds += 5;
    event = 'whirlpool';
  }
  if (sameCell(to, state.exit)) {
    state.finished = true;
    event = 'exit';
  }
  return event;
}

export function useSonar(state, now) {
  if (state.sonarLeft <= 0 || state.finished) return false;
  state.sonarLeft--;
  state.ping = { x: state.player.x, y: state.player.y, at: now };
  revealAround(state, state.player, 4);
  return true;
}

// Sentinels glide along their patrol path and turn at each end. Returns true
// when one catches the player (who is swept back to harbour, +8 seconds).
export function advanceSentinels(state, dtSeconds, now) {
  let caught = false;
  for (const sentry of state.sentinels) {
    sentry.pos += sentry.dir * sentry.speed * dtSeconds;
    if (sentry.pos >= sentry.path.length - 1) { sentry.pos = sentry.path.length - 1; sentry.dir = -1; }
    if (sentry.pos <= 0) { sentry.pos = 0; sentry.dir = 1; }
    const low = Math.floor(sentry.pos);
    const high = Math.min(sentry.path.length - 1, low + 1);
    const frac = sentry.pos - low;
    const a = sentry.path[low], b = sentry.path[high];
    sentry.px = a.x + (b.x - a.x) * frac;
    sentry.py = a.y + (b.y - a.y) * frac;
    sentry.x = Math.round(sentry.px);
    sentry.y = Math.round(sentry.py);
    if (b.x !== a.x) sentry.facingX = (b.x - a.x) * sentry.dir >= 0 ? 1 : -1;
    if (!state.finished && now > state.invulnerableUntil &&
        sentry.x === state.player.x && sentry.y === state.player.y) {
      caught = true;
    }
  }
  if (caught) {
    state.penaltySeconds += 8;
    state.player.x = state.start.x;
    state.player.y = state.start.y;
    state.player.px = state.start.x;
    state.player.py = state.start.y;
    state.invulnerableUntil = now + 2500;
    revealAround(state, state.player, 2);
  }
  return caught;
}

export function chartedPercent(state) {
  return Math.round(100 * state.explored.size / (state.maze.cols * state.maze.rows));
}

export function winBreakdown(state) {
  const timeBonus = Math.max(0, Math.round((state.config.parSeconds - state.elapsed) * 10));
  const stepBonus = Math.max(0, (state.parSteps + 12 - state.steps) * 4);
  const chartBonus = chartedPercent(state) * 2;
  return {
    gate: 500,
    timeBonus,
    stepBonus,
    chartBonus,
    total: 500 + timeBonus + stepBonus + chartBonus,
  };
}

export function openDirections(state, cell) {
  return openNeighbours(state.maze, cell.x, cell.y).map((step) => step.dir.name);
}
