// input.js — keyboard and mouse, translated into plain intentions.
// Arrows/WASD step (hold to keep sailing); clicking a cell asks for a route
// there, which main.js walks step by step so gates and traps still apply.

export const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function attachKeyboard(handlers) {
  const held = new Set();
  addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.has(event.code)) handlers.onStep(KEY_DIRS[event.code]);
      held.add(event.code);
      return;
    }
    if (event.code === 'Space') { event.preventDefault(); handlers.onSonar(); }
    else if (event.code === 'Enter') handlers.onConfirm();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'KeyR') handlers.onRestart();
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => held.clear());
  return {
    heldDirection() {
      for (const code of held) return KEY_DIRS[code];
      return null;
    },
    clear() { held.clear(); },
  };
}

export function attachBoardClick(canvas, geometryOf, onCell) {
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const geo = geometryOf();
    if (!geo) return;
    const cell = {
      x: Math.floor((px - geo.ox) / geo.cs),
      y: Math.floor((py - geo.oy) / geo.cs),
    };
    onCell(cell);
  });
}
