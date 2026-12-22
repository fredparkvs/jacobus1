// Thumb, keyboard or gamepad. Whatever was used last decides the hint wording.
export function createInput(surface, pedal, onUse, actions) {
  const drags = new Map(); // pointerId -> { x0, x }
  let pedalId = null;
  const keys = new Set();
  let device = 'touch';
  const held = []; // gamepad buttons down last frame, so a press acts once

  const fullDrag = () => Math.max(50, Math.min(innerWidth, innerHeight) * 0.18);
  const used = (kind) => {
    device = kind;
    onUse(kind);
  };

  surface.addEventListener('pointerdown', (e) => {
    surface.setPointerCapture(e.pointerId);
    drags.set(e.pointerId, { x0: e.clientX, x: e.clientX });
    used('touch');
  });
  surface.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId);
    if (!d) return;
    d.x = e.clientX;
    // The anchor trails the thumb, so reversing direction responds at once.
    d.x0 = Math.max(d.x - fullDrag(), Math.min(d.x + fullDrag(), d.x0));
  });
  const release = (e) => drags.delete(e.pointerId);
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);

  pedal.addEventListener('pointerdown', (e) => {
    pedal.setPointerCapture(e.pointerId);
    pedalId = e.pointerId;
    pedal.classList.add('on');
    used('touch');
  });
  const lift = () => {
    pedalId = null;
    pedal.classList.remove('on');
  };
  pedal.addEventListener('pointerup', lift);
  pedal.addEventListener('pointercancel', lift);

  const SHORTCUTS = { c: 'view', r: 'radio', m: 'mute' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys.add(key);
    if (!e.repeat) actions[SHORTCUTS[key]]?.();
    used('keys');
  });
  addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));

  const clear = () => {
    drags.clear();
    keys.clear();
    lift();
  };
  addEventListener('blur', clear);

  function gamepad() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
    if (!pad) return { steer: 0, fast: false, slow: false };
    const down = (i) => Boolean(pad.buttons[i]?.pressed);
    const stick = Math.abs(pad.axes[0] ?? 0) > 0.12 ? pad.axes[0] : 0;
    const steer = stick + (down(15) ? 1 : 0) - (down(14) ? 1 : 0);
    const out = { steer, fast: down(7) || down(12), slow: down(6) || down(13) };
    for (const [button, action] of [[0, 'start'], [3, 'view'], [2, 'radio']]) {
      if (down(button) && !held[button]) {
        used('pad');
        actions[action]?.();
      }
      held[button] = down(button);
    }
    if (out.steer || out.fast || out.slow) used('pad');
    return out;
  }

  return {
    clear,
    device: () => device,
    read() {
      const first = drags.values().next().value;
      const pad = gamepad();
      let steer = (first ? (first.x - first.x0) / fullDrag() : 0) + pad.steer;
      if (keys.has('ArrowLeft') || keys.has('a')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) steer += 1;
      return {
        steer,
        fast: pedalId !== null || drags.size > 1 || keys.has('ArrowUp') || keys.has('w') || pad.fast,
        slow: keys.has('ArrowDown') || keys.has('s') || pad.slow,
      };
    },
  };
}
