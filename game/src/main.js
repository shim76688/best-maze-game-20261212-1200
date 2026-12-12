// main.js — Tideglass Chart: screens, timing, HUD and the frame loop.
// The chart rules live in game.js, painting in render.js/minimap.js,
// sound in audio.js, keys and clicks in input.js.

import { setupChart, attemptStep, useSonar, advanceSentinels, chartedPercent, winBreakdown } from './game.js';
import { drawBoard, boardGeometry } from './render.js';
import { drawMinimap } from './minimap.js';
import { createAudio } from './audio.js';
import { attachKeyboard, attachBoardClick } from './input.js';
import { pathBetween, edgeKey } from './maze.js';

const board = document.getElementById('board');
const minimap = document.getElementById('minimap');
const hudEl = document.getElementById('hud');
const msgEl = document.getElementById('msg');
const overlayEl = document.getElementById('overlay');
const audio = createAudio();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const shotMode = params.get('shot');

let state = null;
let mode = 'title'; // 'title' | 'playing' | 'won'
let clockBase = 0; // performance.now() when the current chart's clock started
let clockCarried = 0; // seconds banked before pauses
let lastFrame = performance.now();
let stepCooldownUntil = 0;
let walkQueue = [];
let walkNextAt = 0;
let totalCharts = 0;

function say(text) { msgEl.textContent = text; }

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function startChart(level, carriedScore) {
  state = setupChart(level, seed, carriedScore);
  walkQueue = [];
  chartFloor = carriedScore;
  clockCarried = 0;
  clockBase = performance.now();
  say('Chart ' + level + ' — ' + state.config.name + '. A brass gate bars the way to the tide gate; its key hides in a dead end.');
}

function beginPlay() {
  overlayEl.classList.remove('show');
  mode = 'playing';
  clockBase = performance.now();
  audio.unlock();
}

function showTitle() {
  mode = 'title';
  overlayEl.innerHTML =
    '<div class="card">' +
    '<h2>Tideglass Chart</h2>' +
    '<p>The harbour master\'s best chart sank with the tide. You are the brass ' +
    'compass that still remembers it — sail the reef corridors, chart every ' +
    'turn, and slip through the glowing tide gate before the water turns.</p>' +
    '<p class="small">Find the brass key in a dead end to open the barred gate. ' +
    'Star shards are worth 150. Whirlpools steal 5 seconds, reef sentinels sweep ' +
    'you back to harbour for 8. A sonar ping charts the water around you and ' +
    'points at the gate — but you only carry three.</p>' +
    '<div class="stats">Arrows / WASD or click a cell to sail &middot; Space = sonar<br>' +
    'R = restart chart &middot; M = mute</div>' +
    '<p><button id="btnStart" type="button">Unroll the chart</button></p>' +
    '</div>';
  overlayEl.classList.add('show');
  document.getElementById('btnStart').addEventListener('click', beginPlay);
}

function showWin() {
  mode = 'won';
  totalCharts++;
  const win = winBreakdown(state);
  state.score += win.total;
  overlayEl.innerHTML =
    '<div class="card">' +
    '<h2>Tide Gate Reached</h2>' +
    '<p>Chart ' + state.level + ' (' + state.config.name + ') is yours. ' +
    'The next water is wider, and something with fins patrols it.</p>' +
    '<div class="stats">' +
    'Time ' + formatTime(state.elapsed) + ' (par ' + formatTime(state.config.parSeconds) + ') &middot; ' +
    'Steps ' + state.steps + ' (par ' + state.parSteps + ')<br>' +
    'Star shards ' + state.shardsGot + '/' + state.shardTotal + ' &middot; Charted ' + chartedPercent(state) + '%<br>' +
    'Gate +' + win.gate + ' &middot; Time bonus +' + win.timeBonus +
    ' &middot; Route bonus +' + win.stepBonus + ' &middot; Charting +' + win.chartBonus + '<br>' +
    '<b>Score ' + state.score + '</b></div>' +
    '<p><button id="btnNext" type="button">Next chart (Enter)</button></p>' +
    '</div>';
  overlayEl.classList.add('show');
  document.getElementById('btnNext').addEventListener('click', nextChart);
  say('Through the tide gate in ' + formatTime(state.elapsed) + ' with ' + state.steps + ' steps.');
}

function nextChart() {
  const carried = state.score;
  startChart(state.level + 1, carried);
  beginPlay();
}

function restartChart() {
  if (mode === 'title') return;
  const carried = state.score - chartEarnings();
  startChart(state.level, Math.max(0, carried));
  beginPlay();
  say('Chart ' + state.level + ' redrawn. The reef has not moved; your memory has.');
}

// Score earned inside the current chart, so a restart cannot farm it twice.
// Tracked from setup: carried score is the floor.
let chartFloor = 0;
function chartEarnings() { return state.score - chartFloor; }

const EVENT_LINES = {
  bump: ['Reef wall. No way through there.', 'bump'],
  locked: ['A barred brass gate. It wants a key — dead ends hide them.', 'locked'],
  gate: ['The key turns; the brass gate swings open. +100', 'gate'],
  key: ['Brass key in hand. Somewhere, a gate just got nervous. +50', 'key'],
  shard: ['Star shard recovered. +150', 'shard'],
  whirlpool: ['Whirlpool! You spin out five seconds poorer.', 'whirlpool'],
  exit: ['', 'win'],
};

function doStep(dirName) {
  if (mode !== 'playing') return;
  const event = attemptStep(state, dirName);
  if (event === 'step') { audio.step(); return; }
  const line = EVENT_LINES[event];
  if (line) {
    if (line[0]) say(line[0]);
    audio[line[1]]();
  }
  if (event === 'exit') showWin();
}

// Click-to-sail: pathfind, respecting closed gates we cannot yet open.
// If the goal sits beyond a locked gate, sail up to the gate and say so.
function sailTo(cell) {
  if (mode !== 'playing') return;
  if (cell.x < 0 || cell.y < 0 || cell.x >= state.maze.cols || cell.y >= state.maze.rows) return;
  const closed = state.gates.filter((gate) => !gate.open);
  const blocking = new Set(closed.slice(state.keysHeld).map((gate) => edgeKey(gate.a, gate.b)));
  const blocker = (a, b) => blocking.has(edgeKey(a, b));
  let path = pathBetween(state.maze, state.player, cell, blocker);
  if (!path) {
    const openPath = pathBetween(state.maze, state.player, cell);
    if (!openPath) { say('No water leads there.'); return; }
    // Walk as far as the locked gate allows.
    path = [openPath[0]];
    for (let i = 1; i < openPath.length; i++) {
      if (blocker(openPath[i - 1], openPath[i])) break;
      path.push(openPath[i]);
    }
    say('That way is barred by a brass gate. Find its key first.');
  }
  walkQueue = path.slice(1);
  walkNextAt = 0;
}

function directionBetween(a, b) {
  if (b.x > a.x) return 'east';
  if (b.x < a.x) return 'west';
  if (b.y > a.y) return 'south';
  return 'north';
}

function sonar() {
  if (mode !== 'playing') return;
  if (useSonar(state, performance.now())) {
    audio.sonar();
    say('Sonar ping — the chart fills in and the needle points at the tide gate. ' +
      state.sonarLeft + ' ping' + (state.sonarLeft === 1 ? '' : 's') + ' left.');
  } else {
    say('No sonar charges left on this chart.');
    audio.locked();
  }
}

const keyboard = attachKeyboard({
  onStep(dir) { walkQueue = []; doStep(dir); },
  onSonar: sonar,
  onConfirm() {
    if (mode === 'title') beginPlay();
    else if (mode === 'won') nextChart();
  },
  onMute() { toggleMute(); },
  onRestart: restartChart,
});

attachBoardClick(board, () => boardGeometry(board, state.maze), sailTo);

function toggleMute() {
  const muted = audio.toggleMute();
  document.getElementById('btnMute').textContent = 'Sound: ' + (muted ? 'off' : 'on');
}

document.getElementById('btnSonar').addEventListener('click', sonar);
document.getElementById('btnRestart').addEventListener('click', restartChart);
document.getElementById('btnMute').addEventListener('click', toggleMute);

document.getElementById('controls').innerHTML =
  '<b>Move</b> arrows / WASD, or <b>click a cell</b> to sail there &middot; ' +
  '<b>Space</b> sonar ping &middot; <b>R</b> restart &middot; <b>M</b> mute &middot; ' +
  'reach the glowing <b>EXIT</b> tide gate; the chart at right fills as you explore.';
document.getElementById('legend').innerHTML =
  '<span class="dot" style="background:#ff7a59"></span>you, the brass compass<br>' +
  '<span class="dot" style="background:#ffd97a"></span>tide gate (exit) &middot; brass key<br>' +
  '<span class="dot" style="background:#7fe7dc"></span>star shard (+150)<br>' +
  '<span class="dot" style="background:#b48cff"></span>whirlpool (+5s) &middot; ' +
  '<span class="dot" style="background:#c94f38"></span>reef sentinel (+8s, back to harbour)';

function drawHud() {
  const keyPips = state.keysHeld > 0 ? '<span style="color:#ffd97a">' + '&#9670;'.repeat(state.keysHeld) + '</span> ' + state.keysHeld : '—';
  hudEl.innerHTML =
    '<div><div class="lab">Chart ' + state.level + '</div><b style="font-size:13px">' + state.config.name + '</b></div>' +
    '<div><div class="lab">Time / par</div><b>' + formatTime(state.elapsed) + '</b> <span style="color:#9fc3c9">/ ' + formatTime(state.config.parSeconds) + '</span></div>' +
    '<div><div class="lab">Steps / par</div><b>' + state.steps + '</b> <span style="color:#9fc3c9">/ ' + state.parSteps + '</span></div>' +
    '<div><div class="lab">Score</div><b>' + state.score + '</b></div>' +
    '<div><div class="lab">Star shards</div><b>' + state.shardsGot + ' / ' + state.shardTotal + '</b></div>' +
    '<div><div class="lab">Charted</div><b>' + chartedPercent(state) + '%</b></div>' +
    '<div><div class="lab">Brass keys</div><b>' + keyPips + '</b></div>' +
    '<div><div class="lab">Sonar pings</div><b>' + '&#9673;'.repeat(state.sonarLeft) + '<span style="color:#5b7d8a">' + '&#9673;'.repeat(state.config.sonarCharges - state.sonarLeft) + '</span></b></div>';
}

// Demo states for screenshots: real play, fast-forwarded. The token sails
// the true route (key detour included) so explored water, pickups and the
// HUD all show an honest mid-run chart.
function demoState(level, fraction, elapsedSeconds) {
  startChart(level, 0);
  chartFloor = 0;
  // Sail leg by leg, stopping part-way: replay with a step budget.
  let budget = Math.floor(state.parSteps * fraction) + 18;
  let spent = 0;
  const blocker = () => {
    const closed = state.gates.filter((gate) => !gate.open);
    const blocking = new Set(closed.slice(state.keysHeld).map((gate) => edgeKey(gate.a, gate.b)));
    return (a, b) => blocking.has(edgeKey(a, b));
  };
  while (spent < budget && !state.finished) {
    let path = pathBetween(state.maze, state.player, state.exit, blocker());
    if (!path) {
      const key = state.keys.find((k) => !k.taken);
      if (!key) break;
      path = pathBetween(state.maze, state.player, key, blocker());
      if (!path) break;
    }
    for (let i = 1; i < path.length && spent < budget; i++) {
      const event = attemptStep(state, directionBetween(path[i - 1], path[i]));
      spent++;
      if (event === 'key' && fraction < 1) budget = Math.min(budget, spent + 14);
    }
  }
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  // Park sentinels mid-patrol, away from the token.
  for (const sentry of state.sentinels) {
    sentry.pos = (sentry.path.length - 1) * 0.45;
    const cell = sentry.path[Math.round(sentry.pos)];
    sentry.x = cell.x; sentry.y = cell.y; sentry.px = cell.x; sentry.py = cell.y;
  }
  state.elapsed = elapsedSeconds;
  clockCarried = elapsedSeconds;
  clockBase = performance.now();
  mode = 'playing';
  say(state.keysHeld > 0
    ? 'Key in hand — now find the barred brass gate. Gold water is charted; dark water is not.'
    : 'Mid-chart, sentinels on patrol. Gold water is charted; dark water is not.');
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (mode === 'playing') {
    state.elapsed = clockCarried + (now - clockBase) / 1000 + state.penaltySeconds;
    if (walkQueue.length && now >= walkNextAt) {
      const next = walkQueue.shift();
      doStep(directionBetween(state.player, next));
      walkNextAt = now + 128;
    } else if (!walkQueue.length && now >= stepCooldownUntil) {
      const held = keyboard.heldDirection();
      if (held) {
        doStep(held);
        stepCooldownUntil = now + 148;
      }
    }
    if (advanceSentinels(state, dt, now)) {
      audio.sentinel();
      walkQueue = [];
      say('A reef sentinel caught you! Swept back to harbour, +8 seconds.');
    }
  }
  // Smooth token glide toward its cell.
  state.player.px += (state.player.x - state.player.px) * Math.min(1, dt * 14);
  state.player.py += (state.player.y - state.player.py) * Math.min(1, dt * 14);
  drawBoard(board, state, now);
  drawMinimap(minimap, state);
  drawHud();
  requestAnimationFrame(frame);
}

// Boot: title over a fresh chart, or a screenshot demo state.
if (shotMode === 'play') {
  demoState(3, 0.62, 84);
  useSonar(state, performance.now());
  state.sonarLeft = 2;
} else if (shotMode === 'deep') {
  demoState(5, 0.5, 132);
} else if (shotMode === 'win') {
  demoState(2, 1.6, 96);
  if (!state.finished) {
    state.player.x = state.exit.x;
    state.player.y = state.exit.y;
    state.player.px = state.exit.x;
    state.player.py = state.exit.y;
    state.finished = true;
  }
  showWin();
} else if (shotMode === 'title') {
  startChart(1, 0);
  chartFloor = 0;
  showTitle();
} else {
  startChart(1, 0);
  chartFloor = 0;
  showTitle();
}
requestAnimationFrame(frame);
