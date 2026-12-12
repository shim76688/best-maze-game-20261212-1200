// render.js — painting the sunken chart. Explored water is warm parchment,
// uncharted water stays deep teal, reef walls carry a brass edge, and the
// tide gate burns gold so the way out is never in doubt.

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function boardGeometry(canvas, maze) {
  const cs = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  return {
    cs,
    ox: (canvas.width - cs * maze.cols) / 2,
    oy: (canvas.height - cs * maze.rows) / 2,
  };
}

function drawCompassRose(ctx, cx, cy, radius, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#d9a441';
  ctx.fillStyle = '#d9a441';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const ang = i * Math.PI / 4;
    const long = i % 2 === 0;
    const len = radius * (long ? 1.18 : 0.78);
    const spread = 0.16;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.lineTo(cx + Math.cos(ang + spread) * radius * 0.22, cy + Math.sin(ang + spread) * radius * 0.22);
    ctx.lineTo(cx + Math.cos(ang - spread) * radius * 0.22, cy + Math.sin(ang - spread) * radius * 0.22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFloor(ctx, state, geo) {
  const { cols, rows } = state.maze;
  const { cs, ox, oy } = geo;
  ctx.fillStyle = '#082539';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // Depth contours drifting under the whole chart.
  ctx.strokeStyle = 'rgba(110,180,205,0.10)';
  ctx.lineWidth = 1.4;
  for (let ring = 1; ring <= 5; ring++) {
    ctx.beginPath();
    ctx.ellipse(ctx.canvas.width * 0.52, ctx.canvas.height * 0.48,
      ring * 118, ring * 82, -0.22, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const seen = state.explored.has(x + ',' + y);
      const jitter = hash2(x, y) * 0.05;
      if (seen) {
        ctx.fillStyle = (x + y) % 2 ? '#e8d5a4' : '#dfc68d';
      } else {
        ctx.fillStyle = (x + y) % 2 ? '#16405a' : '#133850';
      }
      ctx.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5);
      if (seen && hash2(y, x) > 0.72) {
        ctx.fillStyle = 'rgba(122,84,32,' + (0.10 + jitter) + ')';
        ctx.beginPath();
        ctx.arc(ox + (x + 0.25 + hash2(x, x) * 0.5) * cs,
          oy + (y + 0.25 + hash2(y, y) * 0.5) * cs, cs * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawCompassRose(ctx, ox + cs * 1.15, oy + cs * 1.15, cs * 0.85, 0.20);
  drawCompassRose(ctx, ox + (cols - 1.15) * cs, oy + (rows - 1.15) * cs, cs * 0.85, 0.16);
}

function drawWalls(ctx, state, geo) {
  const { cols, rows, walls } = state.maze;
  const { cs, ox, oy } = geo;
  const segments = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = walls[y * cols + x];
      const x0 = ox + x * cs, y0 = oy + y * cs, x1 = x0 + cs, y1 = y0 + cs;
      if (cell & 1) segments.push([x0, y0, x1, y0]);
      if (cell & 8) segments.push([x0, y0, x0, y1]);
      if (x === cols - 1 && (cell & 2)) segments.push([x1, y0, x1, y1]);
      if (y === rows - 1 && (cell & 4)) segments.push([x0, y1, x1, y1]);
    }
  }
  ctx.lineCap = 'round';
  const passes = [
    { style: 'rgba(3,14,22,0.85)', width: Math.max(7, cs * 0.24), dy: 2 },
    { style: '#0d2f45', width: Math.max(5.5, cs * 0.19), dy: 0 },
    { style: 'rgba(255,217,122,0.85)', width: Math.max(1.8, cs * 0.055), dy: -cs * 0.045 },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const s of segments) {
      ctx.moveTo(s[0], s[1] + pass.dy);
      ctx.lineTo(s[2], s[3] + pass.dy);
    }
    ctx.stroke();
  }
}

function drawExitGate(ctx, state, geo, now) {
  const { cs, ox, oy } = geo;
  const ex = ox + (state.exit.x + 0.5) * cs;
  const ey = oy + (state.exit.y + 0.5) * cs;
  const pulse = 0.5 + 0.5 * Math.sin(now / 300);
  const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, cs * (1.25 + pulse * 0.4));
  glow.addColorStop(0, 'rgba(255,236,170,1)');
  glow.addColorStop(0.4, 'rgba(255,176,66,0.42)');
  glow.addColorStop(1, 'rgba(255,176,66,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ex - cs * 1.8, ey - cs * 1.8, cs * 3.6, cs * 3.6);
  // Stone arch with a bright doorway.
  ctx.fillStyle = '#6e4510';
  ctx.beginPath();
  ctx.arc(ex, ey + cs * 0.06, cs * 0.40, Math.PI, 0);
  ctx.lineTo(ex + cs * 0.40, ey + cs * 0.42);
  ctx.lineTo(ex - cs * 0.40, ey + cs * 0.42);
  ctx.closePath(); ctx.fill();
  const door = ctx.createLinearGradient(ex, ey - cs * 0.3, ex, ey + cs * 0.42);
  door.addColorStop(0, '#fff6cf');
  door.addColorStop(1, '#ffb84d');
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.arc(ex, ey + cs * 0.06, cs * 0.27, Math.PI, 0);
  ctx.lineTo(ex + cs * 0.27, ey + cs * 0.42);
  ctx.lineTo(ex - cs * 0.27, ey + cs * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,69,16,0.8)';
  ctx.lineWidth = Math.max(1.5, cs * 0.04);
  ctx.beginPath();
  ctx.moveTo(ex, ey - cs * 0.20); ctx.lineTo(ex, ey + cs * 0.42);
  ctx.stroke();
  // Label pill under the arch, always readable.
  const label = 'EXIT';
  ctx.font = 'bold ' + Math.max(10, cs * 0.30) + 'px Verdana, sans-serif';
  const w = ctx.measureText(label).width + 12;
  const ly = Math.max(14, ey - cs * 0.62);
  ctx.fillStyle = 'rgba(60,36,4,0.92)';
  ctx.beginPath();
  ctx.roundRect(ex - w / 2, ly - 9, w, 18, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, ex, ly + 0.5);
  ctx.textBaseline = 'alphabetic';
}

function drawKey(ctx, cell, geo, now) {
  const { cs, ox, oy } = geo;
  const cx = ox + (cell.x + 0.5) * cs;
  const cy = oy + (cell.y + 0.5) * cs + Math.sin(now / 280) * cs * 0.045;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = '#b9822e';
  ctx.lineWidth = Math.max(3, cs * 0.10);
  ctx.beginPath(); ctx.arc(-cs * 0.16, 0, cs * 0.15, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd97a';
  ctx.lineWidth = Math.max(2, cs * 0.065);
  ctx.beginPath(); ctx.arc(-cs * 0.16, 0, cs * 0.15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-cs * 0.02, 0); ctx.lineTo(cs * 0.30, 0);
  ctx.moveTo(cs * 0.18, 0); ctx.lineTo(cs * 0.18, cs * 0.14);
  ctx.moveTo(cs * 0.30, 0); ctx.lineTo(cs * 0.30, cs * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawShard(ctx, cell, geo, now) {
  const { cs, ox, oy } = geo;
  const cx = ox + (cell.x + 0.5) * cs;
  const cy = oy + (cell.y + 0.5) * cs;
  const r = cs * (0.24 + 0.035 * Math.sin(now / 240 + cell.x));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now / 1600 + cell.x * 0.7);
  ctx.fillStyle = '#7fe7dc';
  ctx.strokeStyle = '#0e6b63';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = i * Math.PI / 4;
    const rad = i % 2 ? r * 0.38 : r;
    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawWhirlpool(ctx, cell, geo, now) {
  const { cs, ox, oy } = geo;
  const cx = ox + (cell.x + 0.5) * cs;
  const cy = oy + (cell.y + 0.5) * cs;
  ctx.save();
  ctx.translate(cx, cy);
  for (let arm = 0; arm < 3; arm++) {
    ctx.strokeStyle = arm % 2 ? 'rgba(190,140,255,0.9)' : 'rgba(120,80,220,0.9)';
    ctx.lineWidth = Math.max(2, cs * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.08) {
      const ang = arm * (Math.PI * 2 / 3) + t * 3.6 + now / 420;
      const rad = cs * 0.36 * t;
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#2a1650';
  ctx.beginPath(); ctx.arc(0, 0, cs * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBrassGate(ctx, gate, geo) {
  const { cs, ox, oy } = geo;
  const ax = ox + (gate.a.x + 0.5) * cs, ay = oy + (gate.a.y + 0.5) * cs;
  const bx = ox + (gate.b.x + 0.5) * cs, by = oy + (gate.b.y + 0.5) * cs;
  const mx = (ax + bx) / 2, my = (ay + by) / 2;
  const vertical = gate.a.x === gate.b.x;
  const half = cs * 0.5;
  ctx.save();
  ctx.translate(mx, my);
  if (!vertical) ctx.rotate(Math.PI / 2);
  // Barred door filling the passage.
  ctx.fillStyle = gate.open ? 'rgba(90,60,20,0.35)' : '#4a2f0e';
  ctx.fillRect(-half, -cs * 0.14, cs, cs * 0.28);
  ctx.strokeStyle = gate.open ? 'rgba(217,164,65,0.4)' : '#ffd97a';
  ctx.lineWidth = Math.max(2.4, cs * 0.075);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cs * 0.19, -cs * 0.20);
    ctx.lineTo(i * cs * 0.19, cs * 0.20);
    ctx.stroke();
  }
  ctx.strokeStyle = gate.open ? 'rgba(217,164,65,0.4)' : '#d9a441';
  ctx.beginPath();
  ctx.moveTo(-half, -cs * 0.20); ctx.lineTo(half, -cs * 0.20);
  ctx.moveTo(-half, cs * 0.20); ctx.lineTo(half, cs * 0.20);
  ctx.stroke();
  if (!gate.open) {
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(0, 0, cs * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2f0e';
    ctx.beginPath(); ctx.arc(0, -cs * 0.02, cs * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-cs * 0.025, 0, cs * 0.05, cs * 0.08);
  }
  ctx.restore();
}

function drawSentinel(ctx, sentry, geo, now) {
  const { cs, ox, oy } = geo;
  const cx = ox + (sentry.px + 0.5) * cs;
  const cy = oy + (sentry.py + 0.5) * cs + Math.sin(now / 200 + sentry.phase) * cs * 0.03;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sentry.facingX || 1, 1);
  // Reef-shark silhouette: body, fin, tail, one watching eye.
  ctx.fillStyle = '#c94f38';
  ctx.strokeStyle = '#6e2012';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cs * 0.38, 0);
  ctx.quadraticCurveTo(cs * 0.05, -cs * 0.30, -cs * 0.30, -cs * 0.10);
  ctx.lineTo(-cs * 0.44, -cs * 0.34);
  ctx.lineTo(-cs * 0.38, 0);
  ctx.lineTo(-cs * 0.44, cs * 0.34);
  ctx.lineTo(-cs * 0.30, cs * 0.10);
  ctx.quadraticCurveTo(cs * 0.05, cs * 0.30, cs * 0.38, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-cs * 0.02, -cs * 0.20);
  ctx.lineTo(cs * 0.10, -cs * 0.44);
  ctx.lineTo(cs * 0.18, -cs * 0.16);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cs * 0.20, -cs * 0.06, cs * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20100a';
  ctx.beginPath(); ctx.arc(cs * 0.23, -cs * 0.06, cs * 0.038, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, state, geo, now) {
  const { cs, ox, oy } = geo;
  const p = state.player;
  const cx = ox + (p.px + 0.5) * cs;
  const cy = oy + (p.py + 0.5) * cs + Math.sin(now / 260) * cs * 0.02;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, cs * 0.36, 0, Math.PI * 2);
  const brass = ctx.createRadialGradient(cx - cs * 0.12, cy - cs * 0.14, cs * 0.05, cx, cy, cs * 0.38);
  brass.addColorStop(0, '#ffe9a8');
  brass.addColorStop(0.55, '#d9a441');
  brass.addColorStop(1, '#9a6a1e');
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#5e3d0c';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, cs * 0.245, 0, Math.PI * 2);
  ctx.fillStyle = '#123a52';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const ang = { east: 0, south: Math.PI / 2, west: Math.PI, north: -Math.PI / 2 }[p.facing] || 0;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(ang) * cs * 0.32, cy + Math.sin(ang) * cs * 0.32);
  ctx.lineTo(cx + Math.cos(ang + 2.55) * cs * 0.17, cy + Math.sin(ang + 2.55) * cs * 0.17);
  ctx.lineTo(cx + Math.cos(ang - 2.55) * cs * 0.17, cy + Math.sin(ang - 2.55) * cs * 0.17);
  ctx.closePath();
  ctx.fillStyle = '#ff7a59';
  ctx.fill();
  ctx.strokeStyle = '#7c2d16';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawSonar(ctx, state, geo, now) {
  if (!state.ping) return;
  const age = (now - state.ping.at) / 1000;
  if (age > 1.6) return;
  const { cs, ox, oy } = geo;
  const cx = ox + (state.ping.x + 0.5) * cs;
  const cy = oy + (state.ping.y + 0.5) * cs;
  for (let i = 0; i < 3; i++) {
    const t = age - i * 0.22;
    if (t < 0) continue;
    ctx.beginPath();
    ctx.arc(cx, cy, t * cs * 2.7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(127,231,220,' + Math.max(0, 0.75 - t * 0.5) + ')';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Bearing needle toward the tide gate while the ping rings.
  const ex = ox + (state.exit.x + 0.5) * cs;
  const ey = oy + (state.exit.y + 0.5) * cs;
  const ang = Math.atan2(ey - cy, ex - cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(255,217,122,0.95)';
  ctx.beginPath();
  ctx.moveTo(cs * 1.05, 0);
  ctx.lineTo(cs * 0.55, -cs * 0.17);
  ctx.lineTo(cs * 0.55, cs * 0.17);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBoard(canvas, state, now) {
  const ctx = canvas.getContext('2d');
  const geo = boardGeometry(canvas, state.maze);
  drawFloor(ctx, state, geo);
  for (const key of state.whirlpools) {
    const comma = key.indexOf(',');
    drawWhirlpool(ctx, { x: Number(key.slice(0, comma)), y: Number(key.slice(comma + 1)) }, geo, now);
  }
  for (const key of state.shards) {
    const comma = key.indexOf(',');
    drawShard(ctx, { x: Number(key.slice(0, comma)), y: Number(key.slice(comma + 1)) }, geo, now);
  }
  for (const key of state.keys) if (!key.taken) drawKey(ctx, key, geo, now);
  drawWalls(ctx, state, geo);
  drawExitGate(ctx, state, geo, now);
  for (const gate of state.gates) drawBrassGate(ctx, gate, geo);
  for (const sentry of state.sentinels) drawSentinel(ctx, sentry, geo, now);
  drawSonar(ctx, state, geo, now);
  drawPlayer(ctx, state, geo, now);
  return geo;
}
