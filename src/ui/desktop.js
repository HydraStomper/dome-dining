// Presenter mode: title screen, lunch clock, clickable timeline of one group (18.75 min), one caption per phase
// with live counts, an auto camera that cuts to the shot explaining each phase, and 3D labels.
import * as THREE from 'three';
import { PHASES, BLOCK, SHOW_END } from '../sim/timeline.js';
import { at } from '../sim/schedule.js';
import { SCREENS, renderStory } from './story.js';

export const CAPTIONS = {
  deliver: ['Deliver and clean', 'Drones lower one sealed box per table from the ring, held at 63 °C or more. Six staff wipe each table before its box lands.'],
  enter:   ['Enter', '170 students sanitise at the 4 doors and walk straight to seats they already know. Nobody queues or pays: every meal is pre-ordered and paid for in tuition.'],
  eat:     ['Eat · 9 minutes', 'Every student gets 9 uninterrupted minutes with 505 kcal: 31 g protein, 10.7 g fibre, 10.2 g fat.'],
  buffer:  ['Extra time', 'Slow eaters finish without being rushed.'],
  exit:    ['Exit', 'Lids on, bowls in the compost bins (nothing is washed), out through the same door. Staff start wiping as each table empties.'],
  done:    ['Block 2 is ready', '170 fed in 18.75 minutes, and the next 170 boxes are already on the tables. Blocks 2, 3 and 4 repeat this: 680 fed in 75 minutes.'],
};

export const SHOTS = {
  1: { name: 'Your seat, A7', pos: null, look: null },          // filled in from the seat at runtime
  2: { name: 'Door 1',          pos: [4, 2.2, 24],    look: [0, 1.2, 29.6] },
  3: { name: 'Drones and ring', pos: [-2, 1.7, 17],   look: [-1, 12.8, 7] },
  4: { name: 'Overview',        pos: [-14, 7, 14],    look: [2, 0.5, -2] },   // inside: roof is ~13.9 m above this point
  5: { name: 'Your meal',       pos: null, look: null },          // looking down at your bowl and phone
  6: { name: 'Following drone 1', follow: true },                // chase cam: down to its table, drop, back up to the ring
};
const AUTO = { deliver: 6, enter: 2, eat: 1, buffer: 4, exit: 2, done: 4 };   // the shot that explains each phase

const LABELS = [
  ['Heated ring · 63 °C+', at(10.6, -70, 13.9)],
  ['Drone hatch · UV-C', at(9, -90, 13.1)],
  ['Roof vents · warm air out', at(12, -78.75, 16.2)],
  ['Low grilles · fresh air in', at(29.6, 299, 0.6)],
  ['Filtered fans', at(7.05, 0, 4.5)],
  ['Touch-free sanitiser', [0.75, 1.35, 28.6], 9],   // door props: labelled only up close, else they float over the seat shot
  ['Compost bin', [-2.25, 0.7, 29.25], 9],
];

export function makeDesktop(camera, dom, hud) {
  const state = { t: -0.25, speed: 30, playing: false, shot: 1, yaw: 0, pitch: 0, auto: true, hud: true, labels: true };
  const intro = document.getElementById('intro'), line = document.getElementById('timeline'), tags = document.getElementById('labels');
  let from = null, to = null, k = 1, lastPhase = null, story = 0, capPhase = null, capAt = 0;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderStory(intro, story);   // the reasoning trail comes before the simulation
  const goTo = n => {
    if (n === to || (n === state.shot && !to)) return;
    state.shot = n; state.yaw = state.pitch = 0;
    if (SHOTS[n].follow) { to = null; state.base = null; return; }   // the chase eases in by itself
    from = { p: camera.position.clone(), q: camera.quaternion.clone() }; k = 0; to = n;
  };
  const chase = new THREE.Vector3(), out = new THREE.Vector3();

  // timeline: the one group shown, 5 phases, widths in proportion to their minutes
  const ends = [...PHASES.slice(1).map(p => p[1]), BLOCK];
  line.innerHTML = `<div class="blk"><div class="segs">${PHASES.map(([name, s], i) =>
    `<i class="${name}" style="flex:${ends[i] - s}"></i>`).join('')}</div>
    <span class="g on">Block 1 · 12:00–12:19</span></div>
    <div class="blk next" style="flex:0 0 ${(PHASES[1][1] / SHOW_END) * 100}%"><div class="segs"><i class="deliver" style="flex:1"></i></div><span class="g">Block 2 delivery</span></div><div class="head"></div>`;
  const head = line.querySelector('.head');
  line.addEventListener('pointerdown', e => {
    const r = line.getBoundingClientRect();
    state.t = THREE.MathUtils.clamp((e.clientX - r.left) / r.width, 0, 1) * SHOW_END; e.stopPropagation();
  });
  tags.innerHTML = LABELS.map(([t]) => `<span>${t}</span>`).join('');
  const tagEls = [...tags.children], v = new THREE.Vector3();

  addEventListener('keydown', e => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (intro.hidden) state.playing = !state.playing;
      else if (story < SCREENS.length - 1) renderStory(intro, ++story);
      else if (!intro.classList.contains('out')) {   // the reasoning screens fade away and lunch begins underneath
        intro.classList.add('out'); state.playing = true;
        setTimeout(() => { intro.hidden = true; intro.classList.remove('out'); }, 350);
      }
    }
    if (e.key === 'Backspace' && !intro.hidden && story > 0) { e.preventDefault(); renderStory(intro, --story); }
    if (e.key === 'ArrowRight') state.speed = Math.min(240, state.speed * 2);
    if (e.key === 'ArrowLeft') state.speed = Math.max(1, state.speed / 2);
    if (e.key === 'r' || e.key === 'R') { state.t = -0.25; if (intro.dataset.end) { delete intro.dataset.end; intro.hidden = true; state.playing = true; } }
    if (e.key === 'n' || e.key === 'N') state.jump = (state.jump || 0) + 1;
    if (e.key === 'a' || e.key === 'A') state.auto = !state.auto;
    if (e.key === 'h' || e.key === 'H') state.hud = !state.hud;
    if (e.key === 'l' || e.key === 'L') state.labels = !state.labels;
    if (SHOTS[e.key]) { state.auto = false; goTo(+e.key); }
  });
  let drag = null;
  dom.addEventListener('pointerdown', e => (drag = [e.clientX, e.clientY]));
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', e => {
    if (!drag) return;
    state.yaw -= (e.clientX - drag[0]) * 0.004; state.pitch = THREE.MathUtils.clamp(state.pitch - (e.clientY - drag[1]) * 0.004, -1.2, 1.2);
    drag = [e.clientX, e.clientY];
  });
  const target = new THREE.PerspectiveCamera(); // a camera, so lookAt aims down -Z like the real one

  return {
    state,
    frame(dt, phase) {
      if (state.auto && phase !== lastPhase) goTo(AUTO[phase]);
      lastPhase = phase;
      if (SHOTS[state.shot].follow && state.follow) {
        // 4 m outside the drone (away from the core) and 2.2 m above it: the table shows below as it lands
        chase.fromArray(state.follow); out.set(chase.x, 0, chase.z);
        if (out.lengthSq() < 1) out.set(0, 0, 1);
        out.normalize().multiplyScalar(4.5);
        target.position.set(chase.x + out.x, chase.y + 2.2, chase.z + out.z); target.lookAt(chase.x, chase.y + 0.9, chase.z);   // aim above it so the drone sits low in frame, clear of the caption
        const a = 1 - Math.exp(-dt * 4);
        camera.position.lerp(target.position, a); camera.quaternion.slerp(target.quaternion, a);
      } else if (to) {
        const s = SHOTS[to];
        target.position.fromArray(s.pos); target.lookAt(v.fromArray(s.look));
        k = Math.min(1, k + dt / 1.8); const u = 1 - Math.pow(1 - k, 3);   // ease-out glide
        camera.position.lerpVectors(from.p, target.position, u);
        camera.quaternion.slerpQuaternions(from.q, target.quaternion, u);
        if (k >= 1) { to = null; state.base = camera.quaternion.clone(); }
      } else if (state.base) {
        camera.quaternion.copy(state.base).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ')));
      }
      // 3D labels: project each anchor; hide when behind the camera or off screen
      tags.hidden = !state.labels || !state.hud || !intro.hidden;
      if (!tags.hidden) LABELS.forEach(([, p, near = Infinity], i) => {
        const far = camera.position.distanceTo(v.fromArray(p)) > near;
        v.project(camera);
        const show = !far && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9;
        tagEls[i].style.display = show ? '' : 'none';
        if (show) tagEls[i].style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px, ${(1 - v.y) / 2 * innerHeight}px)`;
      });
    },
    show(clock, ph, stats, perf) {
      hud.hidden = line.hidden = !state.hud || !intro.hidden;   // nothing behind the reasoning screens
      if (hud.hidden) return;
      const [title, text] = ph.block > 0 && ph.phase === 'deliver'   // the turnover between blocks
        ? ['Turnover · preparing Block 2', 'Block 1 has left. Staff wipe each table, and the drones lower the next 18 sealed boxes before Block 2 walks in.']
        : CAPTIONS[ph.phase];
      // a new phase's caption rises in over 0.5 s (the HUD is redrawn every frame, so the motion is computed here)
      if (ph.phase !== capPhase) { capPhase = ph.phase; capAt = performance.now(); }
      const k = Math.min(1, (performance.now() - capAt) / 500), u = 1 - Math.pow(1 - k, 3);
      const capStyle = REDUCED ? `opacity:${u}` : `opacity:${u};transform:translateY(${(1 - u) * 10}px)`;
      hud.innerHTML = `<div class="clock">${clock}</div>
        <div class="meta">Block ${ph.phase === 'done' ? 2 : ph.block + 1} of 4 · ${SHOTS[state.shot].name}${state.auto ? ' · auto camera' : ''}</div>
        <div class="cap" style="${capStyle}"><b>${title}</b>${text}
          <div class="stats">${stats.map(([n, l]) => `<span><em>${n}</em>${l}</span>`).join('')}</div></div>
        <div class="perf">${perf}</div>
        <div class="keys">Space ${state.playing ? 'pause' : 'play'} · ←/→ ${state.speed}× · N next phase · click the timeline to jump · click your food to eat · 1–6 camera · A auto · L labels · H hide</div>`;
      head.style.left = `${(Math.max(0, state.t) / SHOW_END) * 100}%`;
    },
  };
}

export const clockOf = t => { const s = 12 * 3600 + Math.floor(t * 60), p = n => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
