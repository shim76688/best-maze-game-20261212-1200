// minimap.js — the "Charted Waters" panel. It starts almost blank and fills
// in gold as you explore, so progress is visible at a glance. The tide gate
// is charted from the start (you know where you must end up; the maze is in
// how you get there), and a sonar ping stamps a fresh ring of knowledge.

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const { cols, rows } = state.maze;
  const cs = Math.min(canvas.width / cols, canvas.height / rows);
  const ox = (canvas.width - cs * cols) / 2;
  const oy = (canvas.height - cs * rows) / 2;

  ctx.fillStyle = '#071c2b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Faint depth grid over uncharted water.
  ctx.strokeStyle = 'rgba(120,180,200,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= cols; x++) { ctx.moveTo(ox + x * cs, oy); ctx.lineTo(ox + x * cs, oy + rows * cs); }
  for (let y = 0; y <= rows; y++) { ctx.moveTo(ox, oy + y * cs); ctx.lineTo(ox + cols * cs, oy + y * cs); }
  ctx.stroke();

  for (const key of state.explored) {
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    ctx.fillStyle = (x + y) % 2 ? '#d8b978' : '#c9a86a';
    ctx.fillRect(ox + x * cs + 0.5, oy + y * cs + 0.5, cs - 1, cs - 1);
  }

  // Explored walls, so the little chart reads as corridors, not blobs.
  ctx.strokeStyle = 'rgba(60,40,10,0.75)';
  ctx.lineWidth = Math.max(1, cs * 0.14);
  ctx.beginPath();
  for (const key of state.explored) {
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    const cell = state.maze.walls[y * cols + x];
    const x0 = ox + x * cs, y0 = oy + y * cs;
    if (cell & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
    if (cell & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
    if (x === cols - 1 && (cell & 2)) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
    if (y === rows - 1 && (cell & 4)) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
  }
  ctx.stroke();

  function dot(cell, radius, fill, ring) {
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * cs, oy + (cell.y + 0.5) * cs, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (ring) { ctx.lineWidth = 1.6; ctx.strokeStyle = ring; ctx.stroke(); }
  }

  for (const key of state.keys) {
    if (!key.taken && state.explored.has(key.x + ',' + key.y)) {
      dot(key, Math.max(2.6, cs * 0.30), '#ffe9a8', '#8a5a10');
    }
  }
  dot(state.exit, Math.max(3.4, cs * 0.40), '#ffd97a', '#8a5a10');
  dot(state.player, Math.max(3, cs * 0.36), '#ff7a59', '#5e1f0e');

  ctx.font = 'bold 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  const labelX = ox + (state.exit.x + 0.5) * cs;
  const labelY = Math.max(10, oy + state.exit.y * cs - 3);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4,18,28,0.9)';
  ctx.strokeText('EXIT', labelX, labelY);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('EXIT', labelX, labelY);
}
