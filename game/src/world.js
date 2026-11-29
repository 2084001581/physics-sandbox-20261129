// The game's rules and state, with no drawing and no browser in it: the
// tools, the three challenges, the score, and the demo scenes the title
// screen and the screenshots start from. step() advances one fixed step and
// reports what happened, so the caller can react without the world knowing
// about screens or sound.
import {
  BALL, BOMB, CANYON, CHALLENGE, FLAG, GRAVITY, MATERIAL, STAR, STEP, WIND_MAX,
} from './config.js';
import { createPhysics } from './physics.js';

export const TOOL_WOOD = 'wood';
export const TOOL_STEEL = 'steel';
export const TOOL_ROPE = 'rope';
export const TOOL_BOX = 'box';
export const TOOL_BALL = 'ball';
export const TOOL_PIN = 'pin';
export const TOOL_BOMB = 'bomb';
export const TOOL_ERASE = 'erase';
export const TOOL_CANNON = 'cannon';

export const CHALLENGE_SANDBOX = 'sandbox';
export const CHALLENGE_BRIDGE = 'bridge';
export const CHALLENGE_TOWER = 'tower';
export const CHALLENGE_KNOCKDOWN = 'knockdown';

export const CHALLENGE_INFO = {
  [CHALLENGE_SANDBOX]: {
    name: 'Free Sandbox',
    blurb: 'Build anything. No budget, no timer — just gravity, wind and bombs.',
  },
  [CHALLENGE_BRIDGE]: {
    name: 'Bridge the Gap',
    blurb: `Span the canyon with ${CHALLENGE.bridgeBudget} beams or fewer, then roll the ball to the flag. Fewer beams, more stars — and pin the ends to the cliffs (tool 6) so the bridge stays put.`,
  },
  [CHALLENGE_TOWER]: {
    name: 'Reach the Star',
    blurb: 'Build a tower tall enough to touch the golden star — and hold it there for 5 seconds without collapsing.',
  },
  [CHALLENGE_KNOCKDOWN]: {
    name: 'Knockdown Castle',
    blurb: `Topple the box castle with ${CHALLENGE.knockdownBombs} bombs. Knock down ${Math.round(CHALLENGE.knockdownFraction * 100)}% of it to win.`,
  },
};

/** Where the challenge ball starts rolling, and the cannon sits. */
const LAUNCH = { x: 70, y: 520 };
const CANNON = { x: 90, y: 528 };

function breakLimits() {
  const limits = {};
  for (const [kind, mat] of Object.entries(MATERIAL)) limits[kind] = mat.breakStrain;
  return limits;
}

export function createWorld(random) {
  const physics = createPhysics();
  // The two cliffs and the canyon between them.
  physics.addStatic(0, CANYON.groundY, CANYON.left, 720 - CANYON.groundY);
  physics.addStatic(CANYON.right, CANYON.groundY, 1280 - CANYON.right, 720 - CANYON.groundY);

  const state = {
    tool: TOOL_WOOD,
    gravityMode: 'normal',
    wind: 0,
    paused: false,
    challenge: CHALLENGE_SANDBOX,
    score: 0,
    stars: { bridge: 0, tower: 0, knockdown: 0 },
    message: 'Welcome to Skybridge! Drag to build — wood, steel or rope.',
    messageKind: 'info',
    beamsUsed: 0,
    ballsLaunched: 0,
    explosions: 0,
    breaks: 0,
    challengeBall: null,
    ballDelivered: false,
    towerHold: 0,
    bombsLeft: CHALLENGE.knockdownBombs,
    castleTotal: 0,
    castleStart: [],
    challengeWon: false,
    elapsed: 0,
    lastBuildAt: -10,
    effects: [],
    flashes: [],
  };

  function say(message, kind = 'info') {
    state.message = message;
    state.messageKind = kind;
  }

  function addEffect(kind, x, y, count, spread, color) {
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const speed = 40 + random() * spread;
      state.effects.push({
        kind, x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.5 + random() * 0.6,
        age: 0,
        size: 2 + random() * 4,
        color,
      });
    }
    if (state.effects.length > 400) state.effects.splice(0, state.effects.length - 400);
  }

  function burst(x, y, kind, count, color) {
    addEffect(kind, x, y, count, 260, color);
  }

  // ---- demo scenes -------------------------------------------------------

  /** A sturdy truss bridge across the canyon, for the title and screenshots. */
  function buildDemoBridge() {
    const y0 = CANYON.groundY - 8;
    const x0 = CANYON.left - 30;
    const x1 = CANYON.right + 30;
    const span = x1 - x0;
    const n = 8;
    // Deck joints, then diagonals: a real Warren truss.
    const deck = [];
    const apex = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + (span * i) / n;
      const joint = physics.addParticle(x, y0, { kind: 'joint' });
      if (i === 0 || i === n) {
        joint.pinned = true;
        joint.invMass = 0;
      }
      deck.push(joint);
      apex.push(physics.addParticle(x, y0 - 62, { kind: 'joint' }));
    }
    for (let i = 0; i < n; i++) {
      physics.addConstraint(deck[i], deck[i + 1], 'wood');
      physics.addConstraint(apex[i], apex[i + 1], 'wood');
      physics.addConstraint(deck[i], apex[i], 'wood');
      physics.addConstraint(deck[i + 1], apex[i], 'wood');
      physics.addConstraint(deck[i], apex[i + 1], 'steel');
    }
    state.beamsUsed += n * 5;
    return { deck, apex };
  }

  /** A wobbly wooden tower that leans toward the star. */
  function buildDemoTower() {
    const baseX = 560;
    const baseY = CANYON.groundY;
    let prevLeft = physics.addParticle(baseX, baseY, { kind: 'joint', pinned: true });
    let prevRight = physics.addParticle(baseX + 90, baseY, { kind: 'joint', pinned: true });
    for (let level = 0; level < 5; level++) {
      const y = baseY - 62 * (level + 1);
      const wobble = level * 14;
      const left = physics.addParticle(baseX + wobble, y, { kind: 'joint' });
      const right = physics.addParticle(baseX + 90 + wobble, y, { kind: 'joint' });
      physics.addConstraint(prevLeft, left, 'wood');
      physics.addConstraint(prevRight, right, 'wood');
      physics.addConstraint(prevLeft, right, 'wood');
      physics.addConstraint(prevRight, left, 'wood');
      physics.addConstraint(left, right, 'wood');
      prevLeft = left;
      prevRight = right;
    }
    physics.addBall(baseX + 45 + 4 * 14, baseY - 62 * 5 - 24);
    return { top: prevLeft };
  }

  /** The knockdown castle: stacked boxes on the right cliff. */
  function buildCastle() {
    state.castleStart = [];
    const baseX = 1010;
    const baseY = CANYON.groundY;
    const rows = [4, 3, 2, 1];
    for (let row = 0; row < rows.length; row++) {
      const count = rows[row];
      // Boxes sit 52 apart with 44-wide bodies, so their corners (radius 6)
      // only just touch at rest instead of shoving each other off the cliff.
      const y = baseY - 22 - row * 52;
      for (let i = 0; i < count; i++) {
        const x = baseX + (i - (count - 1) / 2) * 52;
        const corners = physics.addBox(x, y);
        for (const c of corners) state.castleStart.push({ p: c, x: c.x, y: c.y });
      }
    }
    state.castleTotal = state.castleStart.length;
    state.bombsLeft = CHALLENGE.knockdownBombs;
  }

  function buildShowcase() {
    physics.clearDynamic();
    state.castleStart = [];
    buildDemoBridge();
    buildDemoTower();
    buildCastle();
    // A few balls resting on the bridge deck, mid-roll.
    physics.addBall(520, CANYON.groundY - 60);
    physics.addBall(700, CANYON.groundY - 90);
    physics.addBall(250, CANYON.groundY - 40);
  }

  // ---- tools -------------------------------------------------------------

  function useToolAt(tool, x, y, drag) {
    if (tool === TOOL_BOX) {
      physics.addBox(x, y);
      burst(x, y, 'dust', 8, '#e8b64c');
      return true;
    }
    if (tool === TOOL_BALL) {
      physics.addBall(x, y);
      state.ballsLaunched++;
      burst(x, y, 'dust', 6, '#e4572e');
      return true;
    }
    if (tool === TOOL_PIN) {
      const p = physics.togglePin(x, y);
      if (p) say(p.pinned ? 'Joint pinned to the sky.' : 'Joint unpinned.', 'info');
      return !!p;
    }
    if (tool === TOOL_BOMB) {
      return detonate(x, y);
    }
    if (tool === TOOL_ERASE) {
      const removed = physics.eraseAt(x, y);
      if (removed > 0) burst(x, y, 'dust', 6, '#9aa7bd');
      return removed > 0;
    }
    if (tool === TOOL_CANNON) {
      return fireCannon(x, y);
    }
    if (drag) {
      const kind = tool === TOOL_WOOD ? 'wood' : tool === TOOL_STEEL ? 'steel' : 'rope';
      const made = physics.addBeam(drag.x, drag.y, x, y, kind);
      if (made.length > 0) {
        state.beamsUsed += made.length;
        state.lastBuildAt = state.elapsed;
        return true;
      }
    }
    return false;
  }

  function detonate(x, y) {
    physics.releaseScaffold();
    const broke = physics.explode(x, y, BOMB.radius, BOMB.impulse);
    state.explosions++;
    state.breaks += broke;
    burst(x, y, 'spark', 26, '#ffb03d');
    burst(x, y, 'smoke', 14, '#5a6270');
    state.flashes.push({ x, y, age: 0, life: 0.22, radius: BOMB.radius });
    if (state.challenge === CHALLENGE_KNOCKDOWN && !state.challengeWon) {
      state.bombsLeft = Math.max(0, state.bombsLeft - 1);
    }
    return true;
  }

  function fireCannon(targetX, targetY) {
    physics.releaseScaffold();
    const ball = physics.addBall(CANNON.x, CANNON.y - 8);
    const dx = targetX - CANNON.x;
    const dy = targetY - CANNON.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.min(760, Math.max(420, dist * 1.1));
    ball.px = ball.x - (dx / dist) * speed * STEP;
    ball.py = ball.y - (dy / dist) * speed * STEP;
    state.ballsLaunched++;
    burst(CANNON.x, CANNON.y, 'smoke', 10, '#c8ccd4');
    return true;
  }

  /** Roll the challenge ball from the left cliff toward the flag. */
  function rollChallengeBall() {
    physics.releaseScaffold();
    if (state.challengeBall && state.challengeBall.alive) return false;
    const ball = physics.addBall(LAUNCH.x, LAUNCH.y);
    ball.px = ball.x - 620 * STEP;
    state.challengeBall = ball;
    state.ballDelivered = false;
    say('Ball rolling! Hold your breath…', 'info');
    return true;
  }

  // ---- challenges ----------------------------------------------------------

  function setChallenge(name) {
    state.challenge = name;
    state.challengeWon = false;
    state.towerHold = 0;
    state.ballDelivered = false;
    state.challengeBall = null;
    state.beamsUsed = 0;
    physics.clearDynamic();
    state.castleStart = [];
    if (name === CHALLENGE_BRIDGE) {
      say(`Bridge the Gap: build across the canyon (${CHALLENGE.bridgeBudget} beams), then press Roll Ball.`, 'info');
    } else if (name === CHALLENGE_TOWER) {
      buildCastle();
      say('Reach the Star: build a tower to the golden star and hold it 5 seconds.', 'info');
    } else if (name === CHALLENGE_KNOCKDOWN) {
      buildCastle();
      say(`Knockdown Castle: ${CHALLENGE.knockdownBombs} bombs — topple ${Math.round(CHALLENGE.knockdownFraction * 100)}% of the castle.`, 'info');
    } else {
      buildShowcase();
      say('Free Sandbox: build anything. Drag to place beams, boxes and balls.', 'info');
    }
  }

  function checkBridge() {
    const ball = state.challengeBall;
    if (!ball || !ball.alive || state.challengeWon) return;
    if (ball.x > FLAG.x && ball.y < CANYON.groundY) {
      state.ballDelivered = true;
      state.challengeWon = true;
      const used = state.beamsUsed;
      const stars = used <= 14 ? 3 : used <= 20 ? 2 : 1;
      state.stars.bridge = Math.max(state.stars.bridge, stars);
      state.score += stars * 100;
      burst(FLAG.x, FLAG.y - 40, 'confetti', 40, '#ffc53d');
      say(`Bridge crossed with ${used} beams — ${stars} star${stars > 1 ? 's' : ''}! +${stars * 100} points.`, 'good');
    } else if (ball.y > 700 || ball.x > 1280) {
      state.challengeBall = null;
      say('The ball fell into the canyon. Strengthen the bridge and roll again.', 'bad');
    }
  }

  function checkTower() {
    if (state.challengeWon) return;
    let touching = false;
    for (const p of physics.liveParticles()) {
      if (p.kind !== 'joint') continue;
      if (Math.hypot(p.x - STAR.x, p.y - STAR.y) < 46) {
        touching = true;
        break;
      }
    }
    if (touching) {
      state.towerHold += STEP;
      if (state.towerHold >= CHALLENGE.towerHoldSeconds) {
        state.challengeWon = true;
        state.stars.tower = Math.max(state.stars.tower, 3);
        state.score += 300;
        burst(STAR.x, STAR.y, 'confetti', 40, '#ffd97a');
        say('The tower touched the star and held — 3 stars! +300 points.', 'good');
      }
    } else {
      state.towerHold = Math.max(0, state.towerHold - STEP * 2);
    }
  }

  function checkKnockdown() {
    if (state.challengeWon || state.castleTotal === 0) return;
    let fallen = 0;
    for (const s of state.castleStart) {
      if (!s.p.alive) {
        fallen++;
        continue;
      }
      if (Math.hypot(s.p.x - s.x, s.p.y - s.y) > 70) fallen++;
    }
    const fraction = fallen / state.castleTotal;
    if (fraction >= CHALLENGE.knockdownFraction) {
      state.challengeWon = true;
      const stars = state.bombsLeft >= 2 ? 3 : state.bombsLeft >= 1 ? 2 : 1;
      state.stars.knockdown = Math.max(state.stars.knockdown, stars);
      state.score += stars * 100;
      burst(1060, 480, 'confetti', 40, '#58c472');
      say(`Castle down! ${Math.round(fraction * 100)}% toppled — ${stars} stars! +${stars * 100} points.`, 'good');
    } else if (state.bombsLeft === 0 && state.explosions > 0) {
      say(`Only ${Math.round(fraction * 100)}% down — press Reset to try again.`, 'bad');
    }
  }

  // ---- main step -----------------------------------------------------------

  function step(dt) {
    state.elapsed += dt;
    // Scaffolding comes off a couple of seconds after the last beam, so a
    // finished build stands or falls on its own even if the player never
    // tests it with a ball, a cannon shot or a bomb.
    if (state.elapsed - state.lastBuildAt > 2.5) physics.releaseScaffold();
    const gravity = { x: state.wind * WIND_MAX, y: GRAVITY[state.gravityMode] };
    const result = physics.step(dt, gravity, breakLimits());
    state.breaks += result.broke;
    if (result.broke > 0) {
      // A snap somewhere in the structure: show where it gave way.
      for (const c of physics.constraints) {
        if (!c.alive && Math.abs(c.strain) > 0.08) {
          burst((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 'dust', 3, '#d9a05f');
          break;
        }
      }
    }
    for (const e of state.effects) {
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 300 * dt;
    }
    state.effects = state.effects.filter((e) => e.age < e.life);
    for (const f of state.flashes) f.age += dt;
    state.flashes = state.flashes.filter((f) => f.age < f.life);
    if (state.challenge === CHALLENGE_BRIDGE) checkBridge();
    else if (state.challenge === CHALLENGE_TOWER) checkTower();
    else if (state.challenge === CHALLENGE_KNOCKDOWN) checkKnockdown();
    return result;
  }

  function resetChallenge() {
    setChallenge(state.challenge);
  }

  function clearAll() {
    physics.clearDynamic();
    state.castleStart = [];
    state.beamsUsed = 0;
    state.challengeBall = null;
    state.ballDelivered = false;
    state.towerHold = 0;
    state.bombsLeft = CHALLENGE.knockdownBombs;
    state.challengeWon = false;
    say('Cleared. A fresh sky to build in.', 'info');
  }

  // Start in the showcase scene so the title screen already looks alive.
  buildShowcase();

  return {
    state, physics,
    step, say, useToolAt, detonate, fireCannon, rollChallengeBall,
    setChallenge, resetChallenge, clearAll,
    buildShowcase, buildDemoBridge, buildDemoTower, buildCastle,
    CANNON, LAUNCH,
  };
}
