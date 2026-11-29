// The screenshot scenes behind ?shot=start|play|flight|build. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { CANYON, FLAG, STEP } from './config.js';
import { CHALLENGE_BRIDGE, CHALLENGE_KNOCKDOWN, CHALLENGE_TOWER } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Build a deliberately weak bridge: a bare deck, no truss, so it sags. */
function buildWeakBridge(world) {
  const { physics } = world;
  const y0 = CANYON.groundY - 8;
  const x0 = CANYON.left - 20;
  const x1 = CANYON.right + 20;
  const n = 9;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const joint = physics.addParticle(x, y0, { kind: 'joint' });
    if (i === 0 || i === n) {
      joint.pinned = true;
      joint.invMass = 0;
    }
    if (prev) physics.addConstraint(prev, joint, 'wood');
    prev = joint;
  }
  world.state.beamsUsed += n;
}

/** A player-style tower: stacked wood beams, built the way a player drags. */
function buildPlayerTower(world) {
  const { physics } = world;
  const baseX = 590;
  const baseY = CANYON.groundY;
  let prevLeft = physics.addParticle(baseX, baseY, { kind: 'joint', pinned: true });
  let prevRight = physics.addParticle(baseX + 80, baseY, { kind: 'joint', pinned: true });
  for (let level = 0; level < 4; level++) {
    const y = baseY - 58 * (level + 1);
    const lean = level * 10;
    const left = physics.addParticle(baseX + lean, y, { kind: 'joint' });
    const right = physics.addParticle(baseX + 80 + lean, y, { kind: 'joint' });
    physics.addConstraint(prevLeft, left, 'wood');
    physics.addConstraint(prevRight, right, 'wood');
    physics.addConstraint(prevLeft, right, 'wood');
    physics.addConstraint(prevRight, left, 'wood');
    physics.addConstraint(left, right, 'wood');
    prevLeft = left;
    prevRight = right;
  }
  physics.addBox(baseX + 120, baseY - 120);
  physics.addBall(baseX + 40 + 30, baseY - 58 * 4 - 30);
  world.state.beamsUsed += 20;
}

function runSteps(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) world.step(STEP);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over the showcase. play: a weak bridge mid-collapse with
 * the ball falling. flight: a cannon ball arcing over the canyon. build: a
 * player-built tower and boxes, mid-settle.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.setChallenge(CHALLENGE_BRIDGE);
    buildWeakBridge(world);
    world.rollChallengeBall();
    runSteps(world, 3.6);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'flight') {
    world.setChallenge('sandbox');
    world.fireCannon(FLAG.x - 60, 300);
    world.fireCannon(FLAG.x - 200, 260);
    runSteps(world, 1.15);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    world.setChallenge('sandbox');
    world.physics.clearDynamic();
    buildPlayerTower(world);
    // Props on solid ground, not over the canyon: a ball resting on the
    // left cliff and two boxes stacked on the right one.
    world.physics.addBall(250, CANYON.groundY - 40);
    world.physics.addBox(1020, CANYON.groundY - 24);
    world.physics.addBox(1020, CANYON.groundY - 70);
    runSteps(world, 1.4);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'tower') {
    world.setChallenge(CHALLENGE_TOWER);
    buildPlayerTower(world);
    runSteps(world, 2.2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'knockdown') {
    world.setChallenge(CHALLENGE_KNOCKDOWN);
    world.detonate(1060, 470);
    runSteps(world, 1.6);
    return { screen: SCREEN_PLAY };
  }
  // start (and anything unknown): the title over the showcase scene.
  world.setChallenge('sandbox');
  return { screen: SCREEN_TITLE };
}
