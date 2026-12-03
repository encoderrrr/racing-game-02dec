// Keyboard and mouse input. Arrows or WASD steer, Space is the handbrake,
// P pauses, M mutes, Enter confirms. Clicks are reported in canvas pixels so
// the title and results screens can have real buttons.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];

  function codeOf(e) { return e.code || e.key; }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(codeOf(e))) e.preventDefault();
    if (!e.repeat) pressed.add(codeOf(e));
    held.add(codeOf(e));
  });
  window.addEventListener('keyup', (e) => held.delete(codeOf(e)));
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    });
  });
  window.addEventListener('blur', () => held.clear());

  const down = (...codes) => codes.some((c) => held.has(c));

  return {
    /** -1 left, 0 straight, 1 right. */
    steer() { return (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0); },
    throttle() { return down('ArrowUp', 'KeyW'); },
    brake() { return down('ArrowDown', 'KeyS'); },
    handbrake() { return held.has('Space'); },
    /** True once for each key press since the last frame; cleared by endFrame. */
    action(name) {
      for (const code of pressed) if (KEY_ACTIONS[code] === name) return true;
      return false;
    },
    /** Clicks since the last frame, in canvas pixels; cleared by endFrame. */
    takeClicks() { return clicks.splice(0, clicks.length); },
    endFrame() { pressed.clear(); },
  };
}
