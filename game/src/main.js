// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between three screens:
// title, play and paused.
//
// ?seed=N fixes the random pattern. ?shot=start|play|flight|build (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot. ?selftest=1 plays the game
// with scripted tool calls and writes PASS/FAIL into #selftest.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  CHALLENGE_BRIDGE, CHALLENGE_KNOCKDOWN, CHALLENGE_TOWER,
  TOOL_BOMB, createWorld,
} from './world.js';
import {
  ACTION_CLEAR, ACTION_GRAVITY, ACTION_PAUSE, ACTION_ROLL, createInput,
} from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const GRAVITY_CYCLE = ['normal', 'low', 'zero', 'flip'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.__skybridge = { world, renderer };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // The toolbar and challenge panel are built by the UI, so build it here
  // too: a screenshot must show the build tools, not an empty sidebar.
  setupUI();
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, null, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/**
 * The DOM controls around the canvas, shared by the game and the screenshot
 * scenes. The hooks only touch the world, so they are safe to build once.
 */
let screen = SCREEN_TITLE;
function setupUI() {
  return createUI(world, {
    onTool(tool) {
      world.state.tool = tool;
      audio.click();
    },
    onChallenge(id) {
      world.setChallenge(id);
      audio.click();
    },
    onGravity() {
      cycleGravity();
      audio.click();
    },
    onWind(value) {
      world.state.wind = value;
    },
    onPause() {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    },
    onRoll() {
      if (world.state.challenge === CHALLENGE_BRIDGE) {
        if (world.rollChallengeBall()) audio.pop();
      }
    },
    onReset() {
      world.resetChallenge();
      audio.click();
    },
    onClear() {
      world.clearAll();
      audio.click();
    },
    onMute() {
      return audio.toggleMute();
    },
  });
}

function announce(message) {
  status.textContent = message;
}

function cycleGravity() {
  const i = GRAVITY_CYCLE.indexOf(world.state.gravityMode);
  world.state.gravityMode = GRAVITY_CYCLE[(i + 1) % GRAVITY_CYCLE.length];
  world.say(`Gravity: ${world.state.gravityMode}.`, 'info');
}

/** Scripted play-through: every tool, every challenge, no real mouse. */
function runSelfTest() {
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok, detail });
  try {
    // 1. Build beams with the drag tool path: a deck chained end to end
    // across the canyon, its ends on the cliff tops so they anchor.
    world.setChallenge(CHALLENGE_BRIDGE);
    const before = world.physics.counts().beams;
    for (let i = 0; i < 7; i++) {
      world.useToolAt('wood', 440 + i * 80, 552, { x: 360 + i * 80, y: 552 });
    }
    const after = world.physics.counts().beams;
    check('build wood beams', after > before, `${before} -> ${after} beams`);

    // 2. Roll the challenge ball and let physics run: it must get onto the
    // deck and well past the canyon's edge instead of dropping straight in.
    const rolled = world.rollChallengeBall();
    for (let i = 0; i < 120; i++) world.step(STEP);
    const ball = world.state.challengeBall;
    check('roll ball moves', rolled && ball && ball.x > 400, `ball x=${ball ? Math.round(ball.x) : 'gone'}`);

    // 3. Cannon, box and ball tools.
    const ballsBefore = world.state.ballsLaunched;
    world.useToolAt('cannon', 900, 300);
    world.useToolAt('box', 300, 400);
    world.useToolAt('ball', 300, 300);
    for (let i = 0; i < 60; i++) world.step(STEP);
    check('cannon + box + ball', world.state.ballsLaunched > ballsBefore, `launched=${world.state.ballsLaunched}`);

    // 4. Bomb breaks things.
    const boomsBefore = world.state.explosions;
    world.useToolAt('bomb', 700, 500);
    for (let i = 0; i < 60; i++) world.step(STEP);
    check('bomb detonates', world.state.explosions > boomsBefore, `explosions=${world.state.explosions}`);

    // 5. Gravity and wind change the simulation.
    world.state.gravityMode = 'zero';
    world.state.wind = 0.6;
    const p = world.physics.addBall(640, 300);
    const y0 = p.y;
    for (let i = 0; i < 60; i++) world.step(STEP);
    check('zero-g + wind moves ball', Math.abs(p.x - 640) > 5 && Math.abs(p.y - y0) < 40, `dx=${Math.round(p.x - 640)} dy=${Math.round(p.y - y0)}`);
    world.state.gravityMode = 'normal';
    world.state.wind = 0;

    // 6. Pin and erase tools.
    const joint = world.physics.addParticle(200, 200, { kind: 'joint' });
    const pinned = world.physics.togglePin(200, 200);
    check('pin joint', pinned === joint && joint.pinned, `pinned=${joint.pinned}`);
    const erased = world.physics.eraseAt(200, 200);
    check('erase joint', erased === 1 && !joint.alive, `erased=${erased}`);

    // 7. Knockdown challenge reacts to a bomb.
    world.setChallenge(CHALLENGE_KNOCKDOWN);
    const castleBefore = world.state.castleTotal;
    world.detonate(1060, 460);
    for (let i = 0; i < 90; i++) world.step(STEP);
    check('knockdown castle hit', castleBefore > 0 && world.state.bombsLeft === 2, `castle=${castleBefore} bombsLeft=${world.state.bombsLeft}`);

    // 8. Tower challenge tracks the star.
    world.setChallenge(CHALLENGE_TOWER);
    const starJoint = world.physics.addParticle(640, 118, { kind: 'joint', pinned: true });
    void starJoint;
    for (let i = 0; i < 60; i++) world.step(STEP);
    check('tower hold timer runs', world.state.towerHold > 0, `hold=${world.state.towerHold.toFixed(2)}s`);

    // 9. Sandbox showcase rebuilds.
    world.setChallenge('sandbox');
    check('showcase builds', world.physics.counts().beams > 20, `beams=${world.physics.counts().beams}`);
  } catch (err) {
    check('no exception', false, String(err && err.message ? err.message : err));
  }
  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  const lines = results.map((r) => `${r.ok ? 'PASS' : 'FAIL'} ${r.name} ${r.detail}`);
  const summary = `SELFTEST ${passed}/${results.length} passed${failed.length ? ` — FAILED: ${failed.map((f) => f.name).join(', ')}` : ''}`;
  const el = document.getElementById('selftest');
  if (el) el.textContent = [summary, ...lines].join('\n');
  document.title = summary;
  window.__shotReady = true;
  window.__selftest = { passed, total: results.length, failed: failed.map((f) => f.name) };
}

function runGame() {
  const input = createInput(canvas, (px, py) => renderer.toField(px, py));
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  const ui = setupUI();

  function startGame() {
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Drag to build.');
  }

  // Pointer: click tools act on press; beam tools act on release (a drag).
  // A tool key pressed in the same frame as the click still counts: take any
  // pending tool switch before reading the current tool.
  input.onDrag((phase, x, y, dragStart) => {
    const pendingTool = input.takeToolKey();
    if (pendingTool) world.state.tool = pendingTool;
    if (screen === SCREEN_TITLE) {
      if (phase === 'down') startGame();
      return;
    }
    if (screen !== SCREEN_PLAY || world.state.paused) return;
    const tool = world.state.tool;
    if (phase === 'down') {
      audio.unlock();
      if (tool === 'wood' || tool === 'steel' || tool === 'rope') return;
      const acted = world.useToolAt(tool, x, y, null);
      if (acted) {
        if (tool === TOOL_BOMB) audio.boom();
        else if (tool === 'cannon') audio.pop();
        else audio.place();
      }
    } else if (phase === 'up' && dragStart) {
      if (tool === 'wood' || tool === 'steel' || tool === 'rope') {
        const acted = world.useToolAt(tool, x, y, dragStart);
        if (acted) audio.place();
      }
    }
  });

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey) {
      world.state.tool = toolKey;
      audio.click();
    }
    if (actions & ACTION_ROLL) {
      if (screen === SCREEN_TITLE || screen === SCREEN_PAUSED) startGame();
      else if (world.state.challenge === CHALLENGE_BRIDGE) world.rollChallengeBall();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_GRAVITY) cycleGravity();
    if (actions & ACTION_CLEAR) world.clearAll();
  }

  function step() {
    const before = world.state.breaks;
    world.step(STEP);
    if (world.state.breaks > before) audio.snap();
    if (world.state.challengeWon && world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY && !world.state.paused) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, input.pointer(), STEP);
    ui.update();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Skybridge Sandbox. Click to start building.');
  requestAnimationFrame(frame);
}

if (selftest) runSelfTest();
else if (shot) runShot(shot);
else runGame();
