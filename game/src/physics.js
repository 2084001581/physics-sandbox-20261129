// The physics engine: verlet particles joined by breakable distance
// constraints, plus circles that bounce off static rectangles. No drawing and
// no browser in here — the world owns the rules, this file only moves dots.
//
// A beam is two particles and one constraint. A box is four corner particles
// with six constraints (four edges, two diagonals), so it holds its shape
// until its joints are overloaded. A ball is one particle with a radius.
// Ropes only pull, never push. Wood snaps when stretched too far; steel
// bends further before it gives way.
import { BALL, BOX, CONSTRAINT_PASSES, FIELD } from './config.js';

/** A joint close enough to reuse instead of starting a new one. Generous, so
 * a joint that sagged while the player lined up the next beam still joins. */
export const SNAP_RADIUS = 48;
/** Beams shorter than this are a tap, not a beam. */
export const MIN_BEAM = 14;
/** Beams longer than this sag and wobble; the tool splits them. */
export const MAX_BEAM = 190;

export function createPhysics() {
  const particles = [];
  const constraints = [];
  const statics = [];
  let nextId = 1;
  let nextGroup = 1;

  function addParticle(x, y, opts = {}) {
    const p = {
      id: nextId++,
      group: opts.group ?? 0,
      kind: opts.kind ?? 'joint',
      x, y, px: x, py: y,
      invMass: opts.pinned ? 0 : (opts.invMass ?? 1),
      radius: opts.radius ?? 4,
      pinned: !!opts.pinned,
      alive: true,
    };
    particles.push(p);
    return p;
  }

  function addConstraint(a, b, kind, rest) {
    const c = {
      a, b, kind,
      rest: rest ?? Math.hypot(b.x - a.x, b.y - a.y),
      alive: true,
      strain: 0,
    };
    constraints.push(c);
    return c;
  }

  /** The nearest live joint to a point, for snapping a beam end onto it. */
  function nearestJoint(x, y, radius, exclude = null) {
    let best = null;
    let bestDist = radius;
    for (const p of particles) {
      if (!p.alive || p.kind !== 'joint' || p === exclude) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  /**
   * A joint placed on solid ground anchors itself: a bridge end dragged
   * onto a cliff top stays there instead of sliding off, and a tower base
   * stands on the ground it was built on. The pin tool can unpin it.
   */
  function anchorIfGrounded(p) {
    for (const r of statics) {
      if (p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 10 && p.y <= r.y + 8) {
        p.pinned = true;
        p.invMass = 0;
        return true;
      }
    }
    return false;
  }

  function jointAt(x, y, exclude = null) {
    const joint = nearestJoint(x, y, SNAP_RADIUS, exclude);
    if (joint) {
      anchorIfGrounded(joint);
      return joint;
    }
    const created = addParticle(x, y, { kind: 'joint' });
    created.fresh = true;
    anchorIfGrounded(created);
    return created;
  }

  /**
   * Lay a beam between two points, snapping each end onto a nearby joint.
   * Long spans are split into two beams with a joint in the middle, so a
   * long bridge sags like a real one instead of staying ruler-straight.
   * Returns the constraints created, or [] when the drag was too short.
   */
  function addBeam(x1, y1, x2, y2, material) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < MIN_BEAM) return [];
    const made = [];
    if (length > MAX_BEAM) {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const mid = jointAt(mx, my);
      const a = jointAt(x1, y1);
      const b = jointAt(x2, y2, a);
      made.push(addConstraint(a, mid, material));
      made.push(addConstraint(mid, b, material));
      scaffoldJoint(a);
      scaffoldJoint(mid);
      scaffoldJoint(b);
      return made;
    }
    const a = jointAt(x1, y1);
    const b = jointAt(x2, y2, a);
    if (a === b) return [];
    made.push(addConstraint(a, b, material));
    scaffoldJoint(a);
    scaffoldJoint(b);
    return made;
  }

  /**
   * Scaffolding: a joint fresh off the beam tool is held in place, so the
   * bridge keeps the shape the player placed while they build the next
   * beam. The scaffold comes off when the player tests the build (rolling
   * the ball, firing the cannon, setting off a bomb) or a couple of seconds
   * after the last beam — then the structure stands or falls on its own.
   */
  function scaffoldJoint(p) {
    if (p.pinned || !p.fresh) return;
    p.fresh = false;
    p.scaffold = true;
    p.pinned = true;
    p.invMass = 0;
  }

  /** Let every scaffolded joint go: the structure is live from here on. */
  function releaseScaffold() {
    let released = 0;
    for (const p of particles) {
      if (!p.alive || !p.scaffold) continue;
      p.scaffold = false;
      p.pinned = false;
      p.invMass = 1;
      released++;
    }
    return released;
  }

  function addBall(x, y) {
    const group = nextGroup++;
    const p = addParticle(x, y, {
      kind: 'ball', group, radius: BALL.radius, invMass: 0.4,
    });
    return p;
  }

  function addBox(x, y) {
    const group = nextGroup++;
    const half = BOX.size / 2;
    const corners = [
      addParticle(x - half, y - half, { kind: 'box', group, radius: 6, invMass: 0.5 }),
      addParticle(x + half, y - half, { kind: 'box', group, radius: 6, invMass: 0.5 }),
      addParticle(x + half, y + half, { kind: 'box', group, radius: 6, invMass: 0.5 }),
      addParticle(x - half, y + half, { kind: 'box', group, radius: 6, invMass: 0.5 }),
    ];
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
    for (const [i, j] of edges) addConstraint(corners[i], corners[j], 'steel');
    return corners;
  }

  /** A static solid rectangle: cliffs, ground and the launch pad. */
  function addStatic(x, y, w, h) {
    const rect = { x, y, w, h };
    statics.push(rect);
    return rect;
  }

  /** Pin or unpin the nearest joint. Returns the joint, or null. */
  function togglePin(x, y) {
    const p = nearestJoint(x, y, SNAP_RADIUS + 8);
    if (!p) return null;
    p.pinned = !p.pinned;
    p.invMass = p.pinned ? 0 : 1;
    return p;
  }

  /** Remove the nearest thing: a whole ball, box or beam joint with its beams. */
  function eraseAt(x, y) {
    let best = null;
    let bestDist = 30;
    for (const p of particles) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - x, p.y - y) - p.radius;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (!best) return 0;
    let removed = 0;
    if (best.group !== 0) {
      for (const p of particles) {
        if (p.alive && p.group === best.group) {
          p.alive = false;
          removed++;
        }
      }
    } else {
      best.alive = false;
      removed = 1;
    }
    for (const c of constraints) {
      if (c.alive && (!c.a.alive || !c.b.alive)) c.alive = false;
    }
    return removed;
  }

  /**
   * A blast: shove everything away from the centre and snap every beam
   * inside the radius. Returns how many constraints it broke.
   */
  function explode(x, y, radius, impulse) {
    let broke = 0;
    for (const p of particles) {
      if (!p.alive || p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const push = impulse * (1 - d / radius) * 0.016;
      const nx = dx / d;
      const ny = dy / d;
      p.px -= nx * push;
      p.py -= ny * push;
    }
    for (const c of constraints) {
      if (!c.alive) continue;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius) {
        c.alive = false;
        broke++;
      }
    }
    return broke;
  }

  function collideStatics(p) {
    for (const r of statics) {
      const cx = Math.max(r.x, Math.min(p.x, r.x + r.w));
      const cy = Math.max(r.y, Math.min(p.y, r.y + r.h));
      let dx = p.x - cx;
      let dy = p.y - cy;
      let dist = Math.hypot(dx, dy);
      if (dist >= p.radius) continue;
      if (dist === 0) {
        // Centre inside the rectangle: push out through the nearest side.
        const left = p.x - r.x;
        const right = r.x + r.w - p.x;
        const top = p.y - r.y;
        const bottom = r.y + r.h - p.y;
        const m = Math.min(left, right, top, bottom);
        if (m === top) { dy = -1; dx = 0; }
        else if (m === bottom) { dy = 1; dx = 0; }
        else if (m === left) { dx = -1; dy = 0; }
        else { dx = 1; dy = 0; }
        dist = 1;
      } else {
        dx /= dist;
        dy /= dist;
      }
      const overlap = p.radius - dist;
      p.x += dx * overlap;
      p.y += dy * overlap;
      // Bounce: reflect the velocity implied by (pos - prev) along the normal.
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vn = vx * dx + vy * dy;
      if (vn < 0) {
        const rest = p.kind === 'ball' ? BALL.restitution : 0.25;
        p.px = p.x - (vx - (1 + rest) * vn * dx);
        p.py = p.y - (vy - (1 + rest) * vn * dy);
      }
      // Grip: a joint resting on solid ground stays put, so a bridge end
      // anchored on a cliff does not slide into the canyon; a ball keeps
      // almost all of its roll, losing only a little to rolling resistance.
      if (dy < -0.7) {
        const tx = p.x - p.px;
        const keep = p.kind === 'joint' ? 0.3 : p.kind === 'ball' ? 0.999 : 0.6;
        p.px = p.x - tx * keep;
      }
    }
  }

  /**
   * Beams are solid planks, not just lines between dots: a ball or a box
   * corner resting on a beam is pushed out of the segment, and the beam
   * takes a share of the push, so a heavy ball sags the bridge it rolls on.
   * A particle never collides with its own beam or its own box.
   */
  function collideSegments(p) {
    for (const c of constraints) {
      if (!c.alive || c.a === p || c.b === p) continue;
      if (p.group !== 0 && (c.a.group === p.group || c.b.group === p.group)) continue;
      const abx = c.b.x - c.a.x;
      const aby = c.b.y - c.a.y;
      // A ball rolls on the road: it rides near-horizontal beams and passes
      // through the steeper members of a truss above the road, the way a car
      // drives through a bridge's frame instead of into its posts. (Steeper
      // than 20 degrees counts as frame, not road.) Boxes, being cargo,
      // land on any beam.
      if (p.kind === 'ball' && Math.abs(aby) > Math.abs(abx) * 0.364) continue;
      const len2 = abx * abx + aby * aby || 0.0001;
      let t = ((p.x - c.a.x) * abx + (p.y - c.a.y) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = c.a.x + abx * t;
      const cy = c.a.y + aby * t;
      let dx = p.x - cx;
      let dy = p.y - cy;
      let dist = Math.hypot(dx, dy);
      if (dist >= p.radius) continue;
      if (dist === 0) {
        dx = 0;
        dy = -1;
        dist = 1;
      } else {
        dx /= dist;
        dy /= dist;
      }
      const overlap = p.radius - dist;
      p.x += dx * overlap;
      p.y += dy * overlap;
      // Bounce: reflect the velocity implied by (pos - prev) along the normal.
      // A ball barely bounces off a beam — it rolls on, so a plank's blunt
      // end is a step to climb, not a wall to bounce off.
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vn = vx * dx + vy * dy;
      if (vn < 0) {
        const rest = p.kind === 'ball' ? 0.1 : 0.2;
        p.px = p.x - (vx - (1 + rest) * vn * dx);
        p.py = p.y - (vy - (1 + rest) * vn * dy);
      }
      // The beam sags a little under the load.
      const total = c.a.invMass + c.b.invMass;
      if (total > 0) {
        const sag = overlap * 0.06;
        c.a.x -= dx * sag * (c.a.invMass / total);
        c.a.y -= dy * sag * (c.a.invMass / total);
        c.b.x -= dx * sag * (c.b.invMass / total);
        c.b.y -= dy * sag * (c.b.invMass / total);
      }
    }
  }

  function collideParticles() {
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        if (!b.alive) continue;
        if (a.group !== 0 && a.group === b.group) continue;
        // A ball or a box rides the beams themselves, not the joints that
        // join them: a joint is a point on the road, and letting the ball
        // smash into it would make every deck entrance a speed bump.
        const jointVsSolid = (x, y) => x.kind === 'joint' && (y.kind === 'ball' || y.kind === 'box');
        if (jointVsSolid(a, b) || jointVsSolid(b, a)) continue;
        const minDist = a.radius + b.radius;
        if (minDist <= 4) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (minDist - d) / d;
        const total = a.invMass + b.invMass;
        if (total === 0) continue;
        const wa = a.invMass / total;
        const wb = b.invMass / total;
        a.x -= dx * overlap * wa;
        a.y -= dy * overlap * wa;
        b.x += dx * overlap * wb;
        b.y += dy * overlap * wb;
      }
    }
  }

  /**
   * One fixed step. `gravity` is {x, y} acceleration, `breakStrain` per
   * material decides when a beam snaps. Returns what broke this step.
   */
  function step(dt, gravity, breakStrainByKind) {
    let broke = 0;
    const dt2 = dt * dt;
    // Loose ends — joints held by fewer than two beams — drift down slowly
    // instead of falling, so a bridge built drag by drag stays connected
    // while the player lines up the next beam. Once a joint joins the
    // structure it feels full gravity.
    const beamCounts = new Map();
    for (const c of constraints) {
      if (!c.alive) continue;
      beamCounts.set(c.a, (beamCounts.get(c.a) ?? 0) + 1);
      beamCounts.set(c.b, (beamCounts.get(c.b) ?? 0) + 1);
    }
    for (const p of particles) {
      if (!p.alive || p.pinned) continue;
      let gx = gravity.x;
      let gy = gravity.y;
      if (p.kind === 'joint' && (beamCounts.get(p) ?? 0) < 2) {
        gx *= 0.15;
        gy *= 0.15;
      }
      const vx = (p.x - p.px) * 0.999;
      const vy = (p.y - p.py) * 0.999;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + gx * dt2;
      p.y += vy + gy * dt2;
    }
    for (let pass = 0; pass < CONSTRAINT_PASSES; pass++) {
      for (const c of constraints) {
        if (!c.alive) continue;
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const len = Math.hypot(dx, dy) || 0.0001;
        const diff = (len - c.rest) / len;
        c.strain = diff;
        if (c.kind === 'rope' && diff <= 0) continue;
        const total = c.a.invMass + c.b.invMass;
        if (total === 0) continue;
        const wa = c.a.invMass / total;
        const wb = c.b.invMass / total;
        c.a.x += dx * diff * wa;
        c.a.y += dy * diff * wa;
        c.b.x -= dx * diff * wb;
        c.b.y -= dy * diff * wb;
      }
    }
    // Snap overloaded beams, after the solver has had its say.
    for (const c of constraints) {
      if (!c.alive) continue;
      const limit = breakStrainByKind[c.kind] ?? 0.2;
      if (Math.abs(c.strain) > limit) {
        c.alive = false;
        broke++;
      }
    }
    for (const p of particles) {
      if (!p.alive) continue;
      if (p.x < p.radius) p.x = p.radius;
      if (p.x > FIELD.width - p.radius) p.x = FIELD.width - p.radius;
      if (p.y < p.radius) p.y = p.radius;
      collideStatics(p);
      // Only balls and box corners ride on beams; joints are the beams' ends.
      if (p.kind === 'ball' || p.kind === 'box') collideSegments(p);
    }
    collideParticles();
    // Anything that fell out of the world is gone.
    for (const p of particles) {
      if (p.alive && p.y > FIELD.height + 80) p.alive = false;
    }
    for (const c of constraints) {
      if (c.alive && (!c.a.alive || !c.b.alive)) c.alive = false;
    }
    return { broke };
  }

  function liveParticles() {
    return particles.filter((p) => p.alive);
  }

  function liveConstraints() {
    return constraints.filter((c) => c.alive);
  }

  function clearDynamic() {
    for (const p of particles) p.alive = false;
    for (const c of constraints) c.alive = false;
  }

  function counts() {
    return {
      particles: liveParticles().length,
      beams: liveConstraints().length,
    };
  }

  return {
    particles, constraints, statics,
    addParticle, addConstraint, addBeam, addBall, addBox, addStatic,
    nearestJoint, togglePin, eraseAt, explode, step, releaseScaffold,
    liveParticles, liveConstraints, clearDynamic, counts,
  };
}
