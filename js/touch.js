// TouchLayer: virtual joystick (left half) + action buttons (right), feeding Input.
// Only installed on touch devices; the keyboard/mouse path is untouched.

export function isTouchDevice() {
  return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
}

export function installTouch(input, canvas) {
  const ui = document.getElementById('touch-ui');
  if (!ui) return;
  ui.style.display = 'block';

  // --- virtual joystick: left half of the screen ---
  const stick = document.getElementById('touch-stick');
  const nub = document.getElementById('touch-nub');
  let stickId = null, stickCx = 0, stickCy = 0;
  const R = 56; // joystick radius in px

  function setJoy(dx, dy) {
    const len = Math.hypot(dx, dy);
    const n = len > 1 ? 1 / len : 1;
    input.joy = { x: dx * n, y: dy * n, mag: Math.min(1, len) };
    nub.style.transform = `translate(${Math.max(-R, Math.min(R, dx * R))}px, ${Math.max(-R, Math.min(R, dy * R))}px)`;
  }
  function clearJoy() {
    input.joy = null;
    nub.style.transform = 'translate(0px, 0px)';
  }

  window.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (stickId === null && t.clientX < innerWidth * 0.45 && !t.target.closest('.tbtn')) {
        stickId = t.identifier;
        stickCx = t.clientX; stickCy = t.clientY;
        stick.style.left = (t.clientX - 70) + 'px';
        stick.style.top = (t.clientY - 70) + 'px';
        stick.style.display = 'block';
        setJoy(0, 0);
      }
    }
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        setJoy(t.clientX - stickCx, t.clientY - stickCy);
        e.preventDefault();
      }
    }
  }, { passive: false });

  function endTouch(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { stickId = null; stick.style.display = 'none'; clearJoy(); }
    }
  }
  window.addEventListener('touchend', endTouch);
  window.addEventListener('touchcancel', endTouch);

  // --- action buttons: attack (hold), dash, interact, map ---
  function bindButton(id, onDown, onUp) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); onDown(); }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); if (onUp) onUp(); }, { passive: false });
  }
  // attack: hold = mouse left held
  bindButton('tbtn-atk', () => { input.mouse.down = true; input.pressedMouse.add('left'); }, () => { input.mouse.down = false; });
  // dash: edge-press space
  bindButton('tbtn-dash', () => { input.keys.add('Space'); input.pressedKeys.add('Space'); }, () => input.keys.delete('Space'));
  // interact: edge-press E
  bindButton('tbtn-use', () => { input.keys.add('KeyE'); input.pressedKeys.add('KeyE'); }, () => input.keys.delete('KeyE'));
  // map toggle: edge-press M
  bindButton('tbtn-map', () => { input.keys.add('KeyM'); input.pressedKeys.add('KeyM'); }, () => input.keys.delete('KeyM'));
}
