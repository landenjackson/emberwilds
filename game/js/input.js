// Input: keyboard + mouse state with "pressed this frame" edges and mouse-aim support.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressedKeys = new Set();
    this.mouse = { x: 640, y: 360, down: false, rdown: false };
    this.pressedMouse = new Set();
    this.joy = null; // touch joystick vector, set by js/touch.js
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressedKeys.add(e.code);
      // Stop the page from scrolling on game keys.
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouse.down = true; this.pressedMouse.add('left'); }
      if (e.button === 2) { this.mouse.rdown = true; this.pressedMouse.add('right'); }
      e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rdown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(code) { return this.keys.has(code); }

  /** Movement axes from WASD, arrows, or the touch joystick, normalised. */
  moveAxis() {
    if (this.joy) return { x: this.joy.x, y: this.joy.y, mag: this.joy.mag };
    let dx = 0, dy = 0;
    if (this.down('KeyW') || this.down('ArrowUp')) dy -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) dy += 1;
    if (this.down('KeyA') || this.down('ArrowLeft')) dx -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) dx += 1;
    const len = Math.hypot(dx, dy);
    return len > 0 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
  }

  /** Consume an edge-triggered key press. */
  pressed(code) {
    if (this.pressedKeys.has(code)) {
      this.pressedKeys.delete(code);
      return true;
    }
    return false;
  }

  pressedMouseOnce(button) {
    if (this.pressedMouse.has(button)) {
      this.pressedMouse.delete(button);
      return true;
    }
    return false;
  }

  endFrame() {
    this.pressedKeys.clear();
    this.pressedMouse.clear();
  }
}
