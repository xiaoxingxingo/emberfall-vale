// Emberfall Vale — keyboard and mouse. Held keys live in a set the update
// loop samples each frame; one-shot actions (board a vehicle, open the map,
// pause) are handed to hooks the main module supplies. Clicking the ground
// drops a waypoint the traveller walks or drives toward.

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput(canvas, hooks) {
  const held = new Set();
  const input = {
    held,
    mouseX: 0,
    mouseY: 0,
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      const length = Math.hypot(x, y);
      return length > 0 ? { x: x / length, y: y / length, active: true } : { x: 0, y: 0, active: false };
    },
    sprinting() {
      return held.has('sprint');
    },
  };

  window.addEventListener('keydown', (event) => {
    hooks.onFirstInteraction();
    const move = MOVE_KEYS[event.code];
    if (move) {
      held.add(move);
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.add('sprint');
    if (event.repeat) return;
    if (event.code === 'KeyE' || event.code === 'Space') { hooks.onBoardOrConfirm(); event.preventDefault(); }
    if (event.code === 'KeyM' || event.code === 'Tab') { hooks.onToggleMap(); event.preventDefault(); }
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'Enter') hooks.onBoardOrConfirm();
  });

  window.addEventListener('keyup', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) held.delete(move);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.delete('sprint');
  });

  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
  });

  canvas.addEventListener('pointerdown', (event) => {
    hooks.onFirstInteraction();
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
    hooks.onGroundClick(event.clientX, event.clientY);
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    hooks.onZoom(event.deltaY < 0 ? 1.12 : 0.89);
  }, { passive: false });

  return input;
}
