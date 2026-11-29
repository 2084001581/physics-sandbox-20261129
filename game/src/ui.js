// The DOM interface around the canvas: the tool toolbar, the top bar, the
// challenge panel and the message toast. The canvas draws the world; this
// file draws the controls and keeps their labels in step with the world.
import { CHALLENGE_INFO, CHALLENGE_BRIDGE, CHALLENGE_KNOCKDOWN, CHALLENGE_TOWER } from './world.js';
import { CHALLENGE } from './config.js';

const TOOLS = [
  { id: 'wood', key: '1', label: 'Wood beam', chip: '#b07a3e' },
  { id: 'steel', key: '2', label: 'Steel beam', chip: '#7d8ea3' },
  { id: 'rope', key: '3', label: 'Rope', chip: '#d8c690' },
  { id: 'box', key: '4', label: 'Wood box', chip: '#e8b64c' },
  { id: 'ball', key: '5', label: 'Ball', chip: '#e4572e' },
  { id: 'pin', key: '6', label: 'Pin joint', chip: '#e8ecf2' },
  { id: 'bomb', key: '7', label: 'Bomb', chip: '#2b2f38' },
  { id: 'erase', key: '8', label: 'Erase', chip: '#e5534b' },
  { id: 'cannon', key: '9', label: 'Cannon', chip: '#454c5c' },
];

const GRAVITY_LABELS = {
  normal: 'Gravity: Normal',
  low: 'Gravity: Low',
  zero: 'Gravity: Zero-G',
  flip: 'Gravity: Flipped',
};

export function createUI(world, hooks) {
  const { state } = world;
  const toolbar = document.getElementById('toolbar');
  const toolButtons = new Map();
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.innerHTML = `<span class="chip" style="background:${tool.chip}"></span><span class="tool-label">${tool.label}</span><span class="tool-key">${tool.key}</span>`;
    button.addEventListener('click', () => hooks.onTool(tool.id));
    toolbar.appendChild(button);
    toolButtons.set(tool.id, button);
  }

  const challengeButtons = new Map();
  for (const [id, info] of Object.entries(CHALLENGE_INFO)) {
    const button = document.createElement('button');
    button.className = 'challenge';
    button.dataset.challenge = id;
    button.textContent = info.name;
    button.addEventListener('click', () => hooks.onChallenge(id));
    document.getElementById('challenge-list').appendChild(button);
    challengeButtons.set(id, button);
  }

  const scoreEl = document.getElementById('score');
  const starsEl = document.getElementById('stars');
  const messageEl = document.getElementById('message');
  const goalNameEl = document.getElementById('goal-name');
  const goalBlurbEl = document.getElementById('goal-blurb');
  const goalProgressEl = document.getElementById('goal-progress');
  const gravityBtn = document.getElementById('gravity-btn');
  const windSlider = document.getElementById('wind-slider');
  const windLabel = document.getElementById('wind-label');
  const pauseBtn = document.getElementById('pause-btn');
  const rollBtn = document.getElementById('roll-btn');
  const resetBtn = document.getElementById('reset-btn');
  const clearBtn = document.getElementById('clear-btn');
  const muteBtn = document.getElementById('mute-btn');

  gravityBtn.addEventListener('click', hooks.onGravity);
  windSlider.addEventListener('input', () => hooks.onWind(Number(windSlider.value) / 100));
  pauseBtn.addEventListener('click', hooks.onPause);
  rollBtn.addEventListener('click', hooks.onRoll);
  resetBtn.addEventListener('click', hooks.onReset);
  clearBtn.addEventListener('click', hooks.onClear);
  muteBtn.addEventListener('click', () => {
    const muted = hooks.onMute();
    muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  });

  let lastMessage = '';

  function update() {
    for (const [id, button] of toolButtons) {
      button.classList.toggle('active', state.tool === id);
    }
    for (const [id, button] of challengeButtons) {
      button.classList.toggle('active', state.challenge === id);
    }
    scoreEl.textContent = `Score ${state.score}`;
    const totalStars = state.stars.bridge + state.stars.tower + state.stars.knockdown;
    starsEl.textContent = `★ ${totalStars}/9`;
    starsEl.title = `Bridge ${state.stars.bridge}★ · Tower ${state.stars.tower}★ · Castle ${state.stars.knockdown}★`;
    gravityBtn.textContent = GRAVITY_LABELS[state.gravityMode];
    pauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
    rollBtn.disabled = state.challenge !== CHALLENGE_BRIDGE;
    windLabel.textContent = state.wind === 0 ? 'Wind: calm' : `Wind: ${state.wind > 0 ? '→' : '←'} ${Math.round(Math.abs(state.wind) * 100)}%`;

    const info = CHALLENGE_INFO[state.challenge];
    goalNameEl.textContent = info.name;
    goalBlurbEl.textContent = info.blurb;
    let progress = '';
    if (state.challenge === CHALLENGE_BRIDGE) {
      progress = `Beams: ${state.beamsUsed} / ${CHALLENGE.bridgeBudget} · ${state.ballDelivered ? 'Ball delivered!' : 'Roll the ball to the flag.'}`;
    } else if (state.challenge === CHALLENGE_TOWER) {
      progress = state.towerHold > 0
        ? `Touching the star… hold ${Math.max(0, CHALLENGE.towerHoldSeconds - state.towerHold).toFixed(1)}s more`
        : 'Build up to the golden star.';
    } else if (state.challenge === CHALLENGE_KNOCKDOWN) {
      progress = `Bombs left: ${state.bombsLeft} · Click the castle to blast it.`;
    } else {
      progress = `Beams ${state.beamsUsed} · Balls ${state.ballsLaunched} · Booms ${state.explosions}`;
    }
    goalProgressEl.textContent = progress;

    if (state.message !== lastMessage) {
      lastMessage = state.message;
      messageEl.textContent = state.message;
      messageEl.className = `show ${state.messageKind}`;
    }
  }

  update();
  return { update };
}
