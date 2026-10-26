// Touch + mouse/keyboard input.
//
// Touch layout:
//   left ~45% of the screen  -> a floating joystick appears where your thumb lands
//   rest of the screen       -> drag to look around
//   buttons                  -> FIRE / AIM / CROUCH / RELOAD / HARVEST
// You can also drag from the FIRE and AIM buttons to keep aiming while you shoot.

const JOY_RADIUS = 55;

export class Input {
  constructor(layer) {
    this.layer = layer;
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.keys = new Set();
    this.pointers = new Map();
    this.enabled = false;
    this.onAction = () => {};
    this.isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    this.joyBase = layer.querySelector('#joy-base');
    this.joyKnob = layer.querySelector('#joy-knob');

    layer.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.moveEvt(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));

    // Stop the page from scrolling / zooming while playing.
    const block = (e) => {
      if (this.enabled && e.target.closest && e.target.closest('#hud')) e.preventDefault();
    };
    document.addEventListener('touchstart', block, { passive: false });
    document.addEventListener('touchmove', block, { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    layer.addEventListener('contextmenu', (e) => e.preventDefault());

    // Desktop: mouse look with pointer lock, keys for everything else.
    document.addEventListener('mousemove', (e) => {
      if (this.enabled && document.pointerLockElement === this.layer) {
        this.look.x += e.movementX * 0.55;
        this.look.y += e.movementY * 0.55;
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!this.enabled || e.repeat) return;
      this.keys.add(e.code);
      const map = { KeyC: 'crouch', ControlLeft: 'crouch', KeyR: 'reload', KeyE: 'harvest', KeyF: 'harvest' };
      if (map[e.code]) this.onAction(map[e.code], true);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) {
      this.pointers.clear();
      this.move.x = this.move.y = 0;
      this.joyBase.style.display = 'none';
      this.keys.clear();
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  down(e) {
    if (!this.enabled) return;
    const btn = e.target.closest('[data-action]');
    if (e.pointerType === 'mouse') {
      if (btn) {
        this.onAction(btn.dataset.action, true);
        return;
      }
      if (document.pointerLockElement !== this.layer) {
        this.layer.requestPointerLock?.();
        return;
      }
      if (e.button === 0) this.onAction('shoot', true);
      if (e.button === 2) this.onAction('aimHold', true);
      this.pointers.set(e.pointerId, { type: 'mouse', button: e.button });
      return;
    }
    e.preventDefault();
    if (btn) {
      const action = btn.dataset.action;
      btn.classList.add('pressed');
      this.onAction(action, true);
      this.pointers.set(e.pointerId, {
        type: 'button', action, btn, x: e.clientX, y: e.clientY,
        look: action === 'shoot' || action === 'aim',
      });
      return;
    }
    const joyInUse = [...this.pointers.values()].some((p) => p.type === 'joy');
    if (e.clientX < window.innerWidth * 0.45 && !joyInUse) {
      this.pointers.set(e.pointerId, { type: 'joy', cx: e.clientX, cy: e.clientY });
      this.joyBase.style.display = 'block';
      this.joyBase.style.left = `${e.clientX}px`;
      this.joyBase.style.top = `${e.clientY}px`;
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    } else {
      this.pointers.set(e.pointerId, { type: 'look', x: e.clientX, y: e.clientY });
    }
  }

  moveEvt(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (p.type === 'joy') {
      let dx = e.clientX - p.cx;
      let dy = e.clientY - p.cy;
      const d = Math.hypot(dx, dy);
      if (d > JOY_RADIUS) {
        dx *= JOY_RADIUS / d;
        dy *= JOY_RADIUS / d;
      }
      this.move.x = dx / JOY_RADIUS;
      this.move.y = -dy / JOY_RADIUS;
      this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (p.type === 'look' || (p.type === 'button' && p.look)) {
      this.look.x += e.clientX - p.x;
      this.look.y += e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
    }
  }

  up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (p.type === 'joy') {
      this.move.x = this.move.y = 0;
      this.joyBase.style.display = 'none';
    } else if (p.type === 'button') {
      p.btn.classList.remove('pressed');
      this.onAction(p.action, false);
    } else if (p.type === 'mouse') {
      if (p.button === 2) this.onAction('aimHold', false);
    }
  }

  // Combined movement from joystick and WASD/arrow keys.
  getMove() {
    let x = this.move.x;
    let y = this.move.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    // walking with keys is a normal walk; hold Shift to run
    if (k.size && !(k.has('ShiftLeft') || k.has('ShiftRight'))) {
      const m = Math.hypot(x, y);
      if (m > 0.8) {
        x *= 0.8 / m;
        y *= 0.8 / m;
      }
    }
    return { x, y };
  }

  consumeLook() {
    const l = { x: this.look.x, y: this.look.y };
    this.look.x = this.look.y = 0;
    return l;
  }
}
