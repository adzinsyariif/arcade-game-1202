// Keyboard and mouse input. Held keys give a movement vector; the mouse gives the aim point
// and held fire; one-shot presses (confirm, pause, mute) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target, toField) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let keyFire = false;
  let mouseFire = false;
  let actions = 0;
  let aimX = 640;
  let aimY = 200;
  let pointerSeen = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (FIRE.has(event.code)) {
      keyFire = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (FIRE.has(event.code)) keyFire = false;
  });
  window.addEventListener('blur', () => {
    left = right = up = down = keyFire = mouseFire = false;
  });

  function updateAim(event) {
    const point = toField(event.clientX, event.clientY);
    aimX = point.x;
    aimY = point.y;
    pointerSeen = true;
  }
  target.addEventListener('pointermove', updateAim);
  target.addEventListener('pointerdown', (event) => {
    updateAim(event);
    mouseFire = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    mouseFire = false;
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Movement vector, each axis -1, 0 or 1. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    aim() {
      return { x: aimX, y: aimY, seen: pointerSeen };
    },
    firing() {
      return keyFire || mouseFire;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
