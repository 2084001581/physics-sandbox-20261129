// Keyboard and pointer input. Held keys give a wind nudge; one-shot presses
// (pause, gravity, tool shortcuts) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// Pointer drags are reported in playfield coordinates, ready for the tools.
import { FIELD } from './config.js';

export const ACTION_PAUSE = 1;
export const ACTION_GRAVITY = 2;
export const ACTION_ROLL = 4;
export const ACTION_CLEAR = 8;

const PAUSE = new Set(['KeyP', 'Escape']);
const GRAVITY = new Set(['KeyG']);
const ROLL = new Set(['KeyR']);
const CLEAR = new Set(['KeyC']);
const TOOL_KEYS = {
  Digit1: 'wood', Digit2: 'steel', Digit3: 'rope', Digit4: 'box',
  Digit5: 'ball', Digit6: 'pin', Digit7: 'bomb', Digit8: 'erase', Digit9: 'cannon',
};

export function createInput(canvas, toField) {
  let actions = 0;
  let toolKey = null;
  let pointerDown = false;
  let pointerX = 0;
  let pointerY = 0;
  let dragStart = null;
  const dragListeners = new Set();

  function fieldPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return toField(event.clientX - rect.left, event.clientY - rect.top);
  }

  window.addEventListener('keydown', (event) => {
    if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (GRAVITY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_GRAVITY;
    } else if (ROLL.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ROLL;
    } else if (CLEAR.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (TOOL_KEYS[event.code]) {
      toolKey = TOOL_KEYS[event.code];
    } else if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_ROLL;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    pointerDown = false;
    dragStart = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = fieldPoint(event);
    pointerDown = true;
    pointerX = p.x;
    pointerY = p.y;
    dragStart = { x: p.x, y: p.y };
    for (const fn of dragListeners) fn('down', p.x, p.y);
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = fieldPoint(event);
    pointerX = p.x;
    pointerY = p.y;
    if (pointerDown) {
      for (const fn of dragListeners) fn('move', p.x, p.y, dragStart);
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (!pointerDown) return;
    pointerDown = false;
    const p = fieldPoint(event);
    for (const fn of dragListeners) fn('up', p.x, p.y, dragStart);
    dragStart = null;
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    onDrag(fn) {
      dragListeners.add(fn);
      return () => dragListeners.delete(fn);
    },
    pointer() {
      return { x: pointerX, y: pointerY, down: pointerDown, dragStart };
    },
  };
}

export { FIELD };
