// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Sky,
// hills, cliffs and water are painted first; beams, boxes, balls and effects
// on top; then the screen's panel. Nothing here changes the world.
import { BALL, BOX, BOMB, CANYON, CHALLENGE, FIELD, FLAG, FONT, MATERIAL, PALETTE, STAR } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const CLOUDS = [
  { x: 120, y: 90, s: 1.1, speed: 6 },
  { x: 480, y: 60, s: 0.8, speed: 9 },
  { x: 830, y: 110, s: 1.3, speed: 5 },
  { x: 1120, y: 70, s: 0.9, speed: 8 },
];

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, width: 0, height: 0 };
  let time = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.width = width;
    view.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = '600') {
    if (!fonts.has(size + weight)) fonts.set(size + weight, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(size + weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky() {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun with a soft halo.
    const sun = context.createRadialGradient(1080, 110, 8, 1080, 110, 90);
    sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    sun.addColorStop(0.4, 'rgba(255, 214, 110, 0.55)');
    sun.addColorStop(1, 'rgba(255, 214, 110, 0)');
    context.fillStyle = sun;
    context.fillRect(970, 0, 220, 220);
    context.fillStyle = '#ffdf8a';
    context.beginPath();
    context.arc(1080, 110, 34, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (const cloud of CLOUDS) {
      const cx = ((cloud.x + time * cloud.speed) % (FIELD.width + 260)) - 130;
      const cy = cloud.y;
      const s = cloud.s;
      context.beginPath();
      context.ellipse(cx, cy, 52 * s, 20 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx - 34 * s, cy + 8 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx + 36 * s, cy + 8 * s, 36 * s, 15 * s, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills() {
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, CANYON.groundY);
    context.quadraticCurveTo(220, 470, 460, CANYON.groundY);
    context.quadraticCurveTo(760, 500, 1020, CANYON.groundY);
    context.quadraticCurveTo(1180, 520, 1280, CANYON.groundY);
    context.lineTo(1280, FIELD.height);
    context.lineTo(0, FIELD.height);
    context.closePath();
    context.fill();
    // Canyon water, gently waving.
    context.fillStyle = PALETTE.water;
    context.fillRect(CANYON.left, 668, CANYON.right - CANYON.left, 52);
    context.strokeStyle = PALETTE.waterLight;
    context.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const wy = 682 + i * 10;
      context.beginPath();
      for (let x = CANYON.left + 6; x <= CANYON.right - 6; x += 14) {
        const y = wy + Math.sin(x * 0.03 + time * 2 + i * 1.7) * 2.5;
        if (x === CANYON.left + 6) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
  }

  function drawCliffs() {
    for (const [x, w] of [[0, CANYON.left], [CANYON.right, FIELD.width - CANYON.right]]) {
      context.fillStyle = PALETTE.cliff;
      context.fillRect(x, CANYON.groundY, w, FIELD.height - CANYON.groundY);
      // Rocky speckles.
      context.fillStyle = PALETTE.cliffDark;
      for (let i = 0; i < 26; i++) {
        const rx = x + ((i * 53 + 17) % w);
        const ry = CANYON.groundY + 24 + ((i * 37) % 110);
        context.fillRect(rx, ry, 7, 5);
      }
      // Grassy top.
      context.fillStyle = PALETTE.cliffTop;
      context.fillRect(x, CANYON.groundY, w, 12);
      context.fillStyle = '#6d9c52';
      for (let i = 0; i < w / 18; i++) {
        const gx = x + i * 18 + 6;
        context.beginPath();
        context.moveTo(gx, CANYON.groundY + 12);
        context.lineTo(gx + 4, CANYON.groundY + 2);
        context.lineTo(gx + 8, CANYON.groundY + 12);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawFlag() {
    context.strokeStyle = '#3a2f22';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(FLAG.x, FLAG.y);
    context.lineTo(FLAG.x, FLAG.y - 84);
    context.stroke();
    const wave = Math.sin(time * 5) * 5;
    context.fillStyle = '#58c472';
    context.beginPath();
    context.moveTo(FLAG.x, FLAG.y - 84);
    context.quadraticCurveTo(FLAG.x + 22, FLAG.y - 80 + wave, FLAG.x + 44, FLAG.y - 72 + wave);
    context.lineTo(FLAG.x, FLAG.y - 58);
    context.closePath();
    context.fill();
    text('FINISH', FLAG.x + 22, FLAG.y - 92, 13, '#ffffff', 'center', '700');
  }

  function drawStar(state) {
    const pulse = 1 + Math.sin(time * 3) * 0.08;
    const glow = context.createRadialGradient(STAR.x, STAR.y, 4, STAR.x, STAR.y, 70);
    glow.addColorStop(0, 'rgba(255, 213, 90, 0.5)');
    glow.addColorStop(1, 'rgba(255, 213, 90, 0)');
    context.fillStyle = glow;
    context.fillRect(STAR.x - 70, STAR.y - 70, 140, 140);
    context.fillStyle = '#ffd54a';
    context.strokeStyle = '#c98f12';
    context.lineWidth = 2;
    starPath(context, STAR.x, STAR.y, 26 * pulse);
    context.fill();
    context.stroke();
    if (state.challenge === 'tower' && state.towerHold > 0) {
      const frac = Math.min(1, state.towerHold / CHALLENGE.towerHoldSeconds);
      context.strokeStyle = '#ffffff';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(STAR.x, STAR.y, 38, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      context.stroke();
      text(`${Math.ceil(CHALLENGE.towerHoldSeconds - state.towerHold)}s`, STAR.x, STAR.y + 58, 16, '#ffffff', 'center', '700');
    }
  }

  function drawCannon(world, pointer) {
    const { x, y } = world.CANNON;
    const angle = pointer ? Math.atan2(pointer.y - y, pointer.x - x) : -0.4;
    context.save();
    context.translate(x, y);
    context.rotate(Math.max(-1.4, Math.min(0.4, angle)));
    context.fillStyle = '#2b2f38';
    context.fillRect(0, -11, 46, 22);
    context.fillStyle = '#454c5c';
    context.fillRect(34, -13, 12, 26);
    context.restore();
    context.fillStyle = '#1d212b';
    context.beginPath();
    context.arc(x, y, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3a4152';
    context.beginPath();
    context.arc(x, y, 10, 0, Math.PI * 2);
    context.fill();
    text('CANNON', x, y + 34, 11, '#ffffff', 'center', '700');
  }

  function drawBeam(c) {
    const mat = MATERIAL[c.kind] ?? MATERIAL.wood;
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = mat.width;
    context.strokeStyle = mat.colorDark;
    context.lineWidth = w + 2;
    context.beginPath();
    context.moveTo(c.a.x, c.a.y);
    context.lineTo(c.b.x, c.b.y);
    context.stroke();
    if (c.kind === 'rope') {
      // Rope sags: draw it as a slight curve.
      const midX = (c.a.x + c.b.x) / 2 + nx * 4;
      const midY = (c.a.y + c.b.y) / 2 + ny * 4 + 5;
      context.strokeStyle = mat.color;
      context.lineWidth = w;
      context.beginPath();
      context.moveTo(c.a.x, c.a.y);
      context.quadraticCurveTo(midX, midY, c.b.x, c.b.y);
      context.stroke();
      return;
    }
    context.strokeStyle = mat.color;
    context.lineWidth = w;
    context.beginPath();
    context.moveTo(c.a.x, c.a.y);
    context.lineTo(c.b.x, c.b.y);
    context.stroke();
    // Grain / highlight down the middle.
    context.strokeStyle = mat.colorLight;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(c.a.x - nx * 1.5, c.a.y - ny * 1.5);
    context.lineTo(c.b.x - nx * 1.5, c.b.y - ny * 1.5);
    context.stroke();
    if (c.kind === 'steel') {
      context.fillStyle = mat.colorDark;
      for (const t of [0.25, 0.5, 0.75]) {
        context.beginPath();
        context.arc(c.a.x + dx * t, c.a.y + dy * t, 2, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawJoints(physics) {
    for (const p of physics.liveParticles()) {
      if (p.kind !== 'joint') continue;
      if (p.pinned) {
        context.fillStyle = '#e8ecf2';
        context.beginPath();
        context.arc(p.x, p.y, 7, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#33415e';
        context.beginPath();
        context.moveTo(p.x - 6, p.y + 5);
        context.lineTo(p.x + 6, p.y + 5);
        context.lineTo(p.x, p.y + 12);
        context.closePath();
        context.fill();
      } else {
        context.fillStyle = 'rgba(20, 26, 38, 0.55)';
        context.beginPath();
        context.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawBalls(physics) {
    for (const p of physics.liveParticles()) {
      if (p.kind !== 'ball') continue;
      const grad = context.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, BALL.radius);
      grad.addColorStop(0, BALL.colorLight);
      grad.addColorStop(0.6, BALL.color);
      grad.addColorStop(1, BALL.colorDark);
      context.fillStyle = grad;
      context.beginPath();
      context.arc(p.x, p.y, BALL.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawBoxes(physics) {
    const seen = new Set();
    for (const p of physics.liveParticles()) {
      if (p.kind !== 'box' || seen.has(p.group)) continue;
      seen.add(p.group);
      const corners = physics.liveParticles().filter((q) => q.group === p.group && q.kind === 'box');
      if (corners.length < 4) continue;
      const cx = corners.reduce((s, q) => s + q.x, 0) / 4;
      const cy = corners.reduce((s, q) => s + q.y, 0) / 4;
      const angle = Math.atan2(corners[1].y - corners[0].y, corners[1].x - corners[0].x);
      context.save();
      context.translate(cx, cy);
      context.rotate(angle);
      const s = BOX.size;
      context.fillStyle = BOX.color;
      context.fillRect(-s / 2, -s / 2, s, s);
      context.strokeStyle = BOX.colorDark;
      context.lineWidth = 3;
      context.strokeRect(-s / 2, -s / 2, s, s);
      context.strokeStyle = BOX.colorDark;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-s / 2, 0);
      context.lineTo(s / 2, 0);
      context.moveTo(0, -s / 2);
      context.lineTo(0, s / 2);
      context.stroke();
      context.fillStyle = BOX.colorLight;
      context.fillRect(-s / 2 + 4, -s / 2 + 4, s - 8, 5);
      context.restore();
    }
  }

  function drawEffects(state) {
    for (const e of state.effects) {
      const alpha = Math.max(0, 1 - e.age / e.life);
      context.globalAlpha = alpha;
      if (e.kind === 'smoke') {
        context.fillStyle = '#8a93a3';
        context.beginPath();
        context.arc(e.x, e.y, e.size * (1 + e.age), 0, Math.PI * 2);
        context.fill();
      } else if (e.kind === 'confetti') {
        context.fillStyle = e.color;
        context.fillRect(e.x - 3, e.y - 2, 6, 4);
      } else {
        context.fillStyle = e.color;
        context.beginPath();
        context.arc(e.x, e.y, e.size * alpha + 1, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
    for (const f of state.flashes) {
      const alpha = Math.max(0, 1 - f.age / f.life);
      const grad = context.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.radius);
      grad.addColorStop(0, `rgba(255, 200, 90, ${0.85 * alpha})`);
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      context.fillStyle = grad;
      context.fillRect(f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2);
    }
  }

  function drawDragPreview(world, pointer) {
    if (!pointer || !pointer.down || !pointer.dragStart) return;
    const tool = world.state.tool;
    const { x: x1, y: y1 } = pointer.dragStart;
    const { x, y } = pointer;
    context.save();
    // Snap rings: the joints this drag would join onto, if any.
    if (tool === 'wood' || tool === 'steel' || tool === 'rope') {
      for (const p of [pointer.dragStart, pointer]) {
        const joint = world.physics.nearestJoint(p.x, p.y, 48);
        if (joint) {
          context.strokeStyle = '#ffc53d';
          context.lineWidth = 2;
          context.beginPath();
          context.arc(joint.x, joint.y, 11, 0, Math.PI * 2);
          context.stroke();
        }
      }
    }
    context.globalAlpha = 0.75;
    context.setLineDash([8, 6]);
    if (tool === 'wood' || tool === 'steel' || tool === 'rope') {
      const mat = MATERIAL[tool];
      context.strokeStyle = mat.colorLight;
      context.lineWidth = mat.width + 2;
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x, y);
      context.stroke();
      context.setLineDash([]);
      text(`${Math.round(Math.hypot(x - x1, y - y1))} px`, (x1 + x) / 2, (y1 + y) / 2 - 12, 13, '#ffffff', 'center', '700');
    } else if (tool === 'box') {
      context.strokeStyle = BOX.colorLight;
      context.lineWidth = 2;
      context.strokeRect(x - BOX.size / 2, y - BOX.size / 2, BOX.size, BOX.size);
    } else if (tool === 'ball') {
      context.strokeStyle = BALL.colorLight;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, BALL.radius, 0, Math.PI * 2);
      context.stroke();
    } else if (tool === 'bomb') {
      context.strokeStyle = '#ff8a5c';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, BOMB.radius, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  function drawWind(state) {
    if (state.wind === 0) return;
    const dir = state.wind > 0 ? 1 : -1;
    const strength = Math.abs(state.wind);
    context.save();
    context.globalAlpha = 0.35 + 0.4 * strength;
    context.strokeStyle = '#ffffff';
    context.fillStyle = '#ffffff';
    context.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const y = 150 + i * 46;
      const x0 = dir > 0 ? 60 : FIELD.width - 60;
      const x1 = x0 + dir * (90 + strength * 120);
      context.beginPath();
      context.moveTo(x0, y);
      context.lineTo(x1, y);
      context.stroke();
      context.beginPath();
      context.moveTo(x1, y);
      context.lineTo(x1 - dir * 12, y - 7);
      context.lineTo(x1 - dir * 12, y + 7);
      context.closePath();
      context.fill();
    }
    context.restore();
    text(state.wind > 0 ? 'WIND →' : '← WIND', FIELD.width / 2, 48, 15, '#ffffff', 'center', '700');
  }

  function drawTitlePanel(state) {
    context.fillStyle = 'rgba(10, 16, 28, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const panelW = 640;
    const panelH = 330;
    const x = (FIELD.width - panelW) / 2;
    const y = (FIELD.height - panelH) / 2 - 20;
    context.fillStyle = 'rgba(20, 28, 46, 0.92)';
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, panelW, panelH, 18);
    context.fill();
    context.stroke();
    text('SKYBRIDGE', FIELD.width / 2, y + 82, 62, '#ffc53d', 'center', '800');
    text('a physics sandbox', FIELD.width / 2, y + 118, 22, PALETTE.muted, 'center');
    text('Build bridges, towers and castles — then break them.', FIELD.width / 2, y + 168, 19, PALETTE.text, 'center');
    text('Drag to build  •  1–9 switch tools  •  G gravity  •  R roll the ball', FIELD.width / 2, y + 202, 16, PALETTE.muted, 'center');
    const totalStars = state.stars.bridge + state.stars.tower + state.stars.knockdown;
    text(`★ ${totalStars} / 9 stars earned`, FIELD.width / 2, y + 238, 17, '#ffd54a', 'center', '700');
    text('Click anywhere to start building', FIELD.width / 2, y + 288, 20, '#ffc53d', 'center', '700');
  }

  function drawPausedPanel() {
    context.fillStyle = 'rgba(10, 16, 28, 0.5)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 54, '#ffffff', 'center', '800');
    text('Press P or click Resume to keep building', FIELD.width / 2, FIELD.height / 2 + 32, 19, PALETTE.muted, 'center');
  }

  /** Paint one frame: the scene, then the panel for the screen the game is on. */
  function draw(world, screen, pointer, dt) {
    time += dt;
    const { state, physics } = world;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, view.width, view.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky();
    drawHills();
    drawCliffs();
    drawFlag();
    drawStar(state);
    drawCannon(world, pointer);
    for (const c of physics.liveConstraints()) drawBeam(c);
    drawJoints(physics);
    drawBoxes(physics);
    drawBalls(physics);
    drawEffects(state);
    drawDragPreview(world, pointer);
    drawWind(state);
    if (screen === SCREEN_TITLE) drawTitlePanel(state);
    else if (screen === SCREEN_PAUSED) drawPausedPanel();
  }

  /** Convert window pixels on the canvas to playfield coordinates. */
  function toField(px, py) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (px * ratio - view.x) / view.scale,
      y: (py * ratio - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField, view };
}
