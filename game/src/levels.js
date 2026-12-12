// levels.js — how each successive chart grows teeth.
// Early charts teach the loop (one gate, a few shards); later ones widen the
// maze and add whirlpools and patrolling reef sentinels, so difficulty comes
// from route choices and risk, not just from a bigger grid.

const CHART_NAMES = [
  'Harbour Shallows', 'The Brass Narrows', 'Whirlpool Reach',
  'Sentinel Reef', 'The Drowned Meridian', 'Chart of Last Light',
];

export function chartName(level) {
  if (level <= CHART_NAMES.length) return CHART_NAMES[level - 1];
  return 'Uncharted Water ' + (level - CHART_NAMES.length);
}

export function levelConfig(level) {
  const step = level - 1;
  return {
    level,
    name: chartName(level),
    cols: Math.min(31, 15 + step * 3),
    rows: Math.min(21, 11 + step * 2),
    braidChance: 0.045,
    gates: level >= 4 ? 2 : 1,
    shards: 4 + Math.min(6, step),
    whirlpools: Math.min(7, step * 2),
    sentinels: level < 2 ? 0 : Math.min(3, level - 1),
    sonarCharges: 3,
    // Par time in seconds; beating it is where the big score lives.
    parSeconds: 55 + step * 35,
  };
}
