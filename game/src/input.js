// Keyboard and mouse state. Held keys live in `down`; keys pressed this frame live in `edges`
// until main.js calls endFrame(), so one tap is one action.

const CAPTURED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyM', 'KeyR', 'Enter',
]);

export function createInput(canvas) {
  const down = new Set();
  const edges = new Set();
  let clicked = false;

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (CAPTURED.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    edges.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  canvas.addEventListener('pointerdown', () => {
    clicked = true;
    edges.add('Pointer');
  });

  const on = (...codes) => codes.some((c) => down.has(c));
  return {
    isDown: on,
    pressed: (...codes) => codes.some((c) => edges.has(c)),
    /** True once per click/tap; clears the flag. */
    takeClick() {
      const c = clicked;
      clicked = false;
      return c;
    },
    /** Screen-plane movement from WASD and the arrow keys, length <= 1. */
    axis() {
      let x = 0;
      let y = 0;
      if (on('KeyA', 'ArrowLeft')) x -= 1;
      if (on('KeyD', 'ArrowRight')) x += 1;
      if (on('KeyW', 'ArrowUp')) y -= 1;
      if (on('KeyS', 'ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    endFrame() {
      edges.clear();
    },
  };
}
