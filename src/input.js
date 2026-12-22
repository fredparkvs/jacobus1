// One thumb: drag left or right anywhere to steer. A second finger or GO speeds up.

export function createInput(surface, pedal, onFirstTouch) {
  const drags = new Map(); // pointerId -> { x0, x }
  let pedalId = null;
  const keys = new Set();

  const fullDrag = () => Math.max(50, Math.min(innerWidth, innerHeight) * 0.18);

  surface.addEventListener('pointerdown', (e) => {
    surface.setPointerCapture(e.pointerId);
    drags.set(e.pointerId, { x0: e.clientX, x: e.clientX });
    onFirstTouch();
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
    onFirstTouch();
  });
  const lift = () => {
    pedalId = null;
    pedal.classList.remove('on');
  };
  pedal.addEventListener('pointerup', lift);
  pedal.addEventListener('pointercancel', lift);

  // Basic arrows for testing on a laptop. Full keyboard and gamepad is a later story.
  addEventListener('keydown', (e) => keys.add(e.key));
  addEventListener('keyup', (e) => keys.delete(e.key));

  const clear = () => {
    drags.clear();
    keys.clear();
    lift();
  };
  addEventListener('blur', clear);

  return {
    clear,
    read() {
      const first = drags.values().next().value;
      let steer = first ? (first.x - first.x0) / fullDrag() : 0;
      if (keys.has('ArrowLeft')) steer -= 1;
      if (keys.has('ArrowRight')) steer += 1;
      return { steer, fast: pedalId !== null || drags.size > 1 || keys.has('ArrowUp') };
    },
  };
}
