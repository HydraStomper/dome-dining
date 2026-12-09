// The pitch's reasoning trail, shown before the simulation: Phase 1 -> Phase 2 -> Real Question -> Phase 3.
// All the wording lives here so it can be edited in one place. Items marked (from notes) are the
// student's own; origins and the extra facts are suggestions to check and reword.

import { summary, COST } from '../sim/costs.js';
import { costChart, money } from './cost-chart.js';
const $ = summary();

export const SCREENS = [
  {
    kind: 'title',
    html: `<h1>Dome Dining</h1>
      <p class="lede">Rebuilding school lunch from first principles: what we assume, what is actually true, and what we built from only the truths.</p>`,
  },
  {
    phase: 'Phase 1 · Deconstruct',
    title: 'Assumptions',
    html: `<table>
      <tr><th>Assumption</th><th>Where the habit came from</th><th>Core Truth it reduces to</th></tr>
      <tr><td><b>Food</b> is cooked on site, just before eating</td><td>Before fridges and safe hot-holding, meals had to be cooked where and when they were eaten</td><td>Nutrients</td></tr>
      <tr><td>Every school needs its own <b>kitchen</b></td><td>Food once travelled badly: it cooled and spoiled on the way, so kitchens sat beside dining halls</td><td>Food can be pre-prepared</td></tr>
      <tr><td>Ingredients sit in <b>storage</b>, raw or frozen, until the day</td><td>Preserving food before modern supply chains</td><td>Raw or frozen ingredients</td></tr>
      <tr><td><b>Sanitation</b> happens once, after everyone has eaten</td><td>One-sitting canteens with a single clean-up at the end</td><td>Unsanitised eating can spread disease; food must be up to health code → Cleanliness</td></tr>
      <tr><td>You pay a <b>cashier</b> the moment you get food</td><td>Shops and markets, where goods and money change hands at the same moment</td><td>2-way exchange system: something in return for nutrients</td></tr>
      <tr><td>Everyone <b>crowds</b> one counter and <b>queues</b> at the same time</td><td>Factory canteens and shift bells that fed every worker past one serving point at once</td><td>The need for nutrients</td></tr>
      <tr><td>You sit wherever is free at long <b>tables</b></td><td>Monastery and army mess halls with long shared benches</td><td>Students need to be seated to eat → Consumption</td></tr>
    </table>`,
  },
  {
    phase: 'Phase 1 · Deconstruct',
    title: 'Core Truths',
    html: `<table class="truths">
      <tr><th>Core Truth</th><th>How the design answers it</th></tr>
      <tr><td>Nutrients</td><td>One bowl: 505 kcal, 31 g protein, 10.7 g fibre, 10.2 g fat</td></tr>
      <tr><td>Students</td><td>680 = 170 × 4</td></tr>
      <tr><td>2-way exchange system</td><td>Pre-ordered in the app and paid for in tuition, before lunch</td></tr>
      <tr><td>Cleanliness</td><td>Sealed compostable bowls (nothing is washed), heated ring, UV-C, sanitisers at every door, tables wiped between blocks</td></tr>
      <tr><td>Consumption</td><td>9 uninterrupted minutes at an allocated seat</td></tr>
      <tr><td>Time</td><td>75 minutes = 4 blocks of 18.75</td></tr>
      <tr><td>Space</td><td>One dome: 180 seats, 4 doors</td></tr>
    </table>
    <p class="note">The deletion test: remove any one of these and lunch can no longer happen. Remove anything on the previous screen and it still can.</p>`,
  },
  {
    phase: 'Phase 2 · Analyse',
    title: 'Absolute Facts',
    html: `<ol class="facts">
      <li>A 14–18-year-old needs 500 kcal from this meal, of which 30 g is protein, 10 g fibre and 10 g fat.</li>
      <li><b>680 × 9 minutes = 6,120 eating-minutes</b> must fit inside 75 minutes, so at least 82 people must be eating at every moment.</li>
      <li>Only a few people can pass through a doorway each second.</li>
      <li>Bacteria that cause food poisoning multiply fastest between about 5 °C and 60 °C.</li>
      <li>To eat, food and mouth must be in the same place; physics doesn't say which one moves. A meal weighs about 0.5 kg, a person about 60 kg.</li>
    </ol>
    <div class="chips"><span>something in return for nutrients</span><span>sanitised</span><span>500 kcal · 30 g protein · 10 g fibre · 10 g fat</span><span>9 minutes uninterrupted</span><span>75-minute total window</span><span>enclosed area</span><span>170 per grade, 4 grades</span></div>`,
  },
  {
    phase: 'Phase 2 · Analyse',
    title: 'One Real Question',
    html: `<p class="q"><em class="ph">How can we transfer <b>500 kcal</b> <span>(30 g protein, 10 g fibre, 10 g fat)</span></em> <em class="ph">to <b>680 students</b>,</em> <em class="ph">with an average consumption time of <b>9 minutes</b> per student,</em> <em class="ph">in a <b>75-minute</b> window,</em> <em class="ph">in an enclosed, sanitized space?</em></p>`,
  },
  {
    phase: 'Phase 3 · Reconstruct',
    title: 'Radical Solution: three moves',
    rail: 'Radical Solution',
    html: `<table class="trace">
      <tr><th>What we built</th><th>Justification: this works because…, not because it resembles the old system</th></tr>
      <tr class="move"><td>1 · Food moves, people don't</td><td>food and mouth must meet, and the meal is 120× lighter than the person <i>(fact 5)</i></td></tr>
      <tr><td>Drones bring one sealed box to each table</td><td>flying uses empty air, so delivery never crosses a walking path <i>(facts 3, 5)</i></td></tr>
      <tr><td>Food sealed in compostable bowls at 63 °C+; used bowls go to compost, never back to be washed</td><td>above 60 °C bacteria cannot multiply, and no used dish is ever handled again <i>(fact 4)</i></td></tr>
      <tr class="move"><td>2 · Eating is split into blocks</td><td>6,120 eating-minutes need only 82 people eating at once, not all 680 <i>(fact 2)</i></td></tr>
      <tr><td>4 blocks of 170, one per grade</td><td>9 + 1.5 + 3 + 1.5 + 3.75 = 18.75 min; 75 ÷ 18.75 = 4; 680 ÷ 4 = 170 ≤ 180 seats <i>(fact 2)</i></td></tr>
      <tr><td>4 doors, 40–45 students each, a sanitiser at every door</td><td>a doorway only passes a few people a second, so 4 doors split the crowd <i>(fact 3)</i></td></tr>
      <tr><td>An allocated seat (A7), booked next to friends in the app</td><td>no minutes are lost searching; the 9 minutes start at the seat <i>(fact 2)</i></td></tr>
      <tr class="move"><td>3 · The exchange happens before lunch</td><td>the 2-way exchange system still happens, just earlier, so none of the 75 minutes is spent paying <i>(fact 2)</i></td></tr>
      <tr><td>Pre-ordered, paid for in tuition</td><td>the meal is settled before lunch starts</td></tr>
      <tr><td>The dome: one room with no pillars, roof vents, filtered fans</td><td>drones reach every seat from above, and food stays sealed and hot until it lands <i>(facts 4, 5)</i></td></tr>
    </table>`,
  },
  {
    phase: 'Phase 3 · Reconstruct',
    rail: 'Does it pay?',
    title: `Drones vs. ${COST.workers} staff carrying the boxes`,
    html: `${costChart({ height: 280 })}
    <div class="stats">
      <div><b>${money($.upfront)}</b><span>up front: ${COST.drones} drones, docks, safety net</span></div>
      <div><b>${money($.dronesPerYear)}/yr</b><span>to run, vs. ${money($.peoplePerYear)}/yr in wages</span></div>
      <div><b>${$.breakEven.toFixed(1)} years</b><span>to pay back, then ${money($.tenYear.saved)} saved by year 10</span></div>
    </div>
    <p class="note">US prices: BLS 2025 wages + 30% benefits, T-Drones MX860 list price. Every estimate is on the handout. Drones fly only between blocks, when no students are inside; wiping staff stay out of the drone lanes.</p>`,
  },
];

// The phase rail: Phase 1 -> 2 -> 3 with the teacher's step names; a bar slides to the current step.
const STEPS = SCREENS.map((sc, i) => ({ i, phase: sc.phase, label: sc.rail || sc.title })).filter(x => x.phase);
const PHASES = [...new Set(STEPS.map(x => x.phase))];
function shell(el) {
  if (el.querySelector(':scope > .stage')) return;
  el.innerHTML = `<nav class="rail" aria-label="Pitch progress">${PHASES.map(ph => `<div class="grp"><small>${ph}</small><div class="steps">${
    STEPS.filter(x => x.phase === ph).map(x => `<span data-i="${x.i}">${x.label}</span>`).join('')}</div></div>`).join('')}<i class="bar"></i></nav><div class="stage"></div>`;
}
function moveBar(el, i) {
  const rail = el.querySelector('.rail'), on = rail.querySelector(`[data-i="${i}"]`);
  rail.hidden = !on;
  rail.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('on', x === on));
  rail.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('done', on && +x.dataset.i < i));
  if (!on) return;
  const r = rail.getBoundingClientRect(), b = on.getBoundingClientRect();
  rail.querySelector('.bar').style.transform = `translateX(${b.left - r.left}px) scaleX(${b.width})`;
}
// Stagger what arrives as a list, count numbers up. Content is visible by default; this only adds motion.
function enter(stage) {
  [...stage.querySelectorAll('tr, .facts li, .chips span, .stats div, .ph')].forEach((x, k) => {
    x.style.setProperty('--i', x.classList.contains('ph') ? [...x.parentNode.children].indexOf(x) : Math.min(k, 10));
    x.classList.add('in');
  });
  stage.querySelectorAll('.stats b').forEach(b => {
    const txt = b.textContent, m = txt.match(/[\d.]+/); if (!m) return;
    const to = +m[0], dp = (m[0].split('.')[1] || '').length, t0 = performance.now();
    const tick = now => {
      const k = Math.min(1, (now - t0 - 250) / 900), u = k <= 0 ? 0 : 1 - Math.pow(1 - k, 4);
      b.textContent = txt.replace(m[0], (to * u).toFixed(dp));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
let shown = -1;
export function renderStory(el, i) {
  shell(el);
  const s = SCREENS[i], last = i === SCREENS.length - 1, stage = el.querySelector('.stage');
  document.documentElement.dataset.dir = i < shown ? 'back' : 'fwd';
  const swap = () => {
    stage.innerHTML = `<div class="card ${s.kind || 'step'}">
      ${s.title ? `<h2>${s.title}</h2>` : ''}
      ${s.html}
      <p class="go">Press <kbd>Space</kbd> ${last ? 'to begin lunch' : 'to continue'}${i ? ' · <kbd>Backspace</kbd> to go back' : ''}</p>
    </div>`;
    moveBar(el, i); enter(stage);
  };
  // the first screen just appears; after that each change is a view transition (old out, new in)
  if (shown >= 0 && document.startViewTransition && !el.hidden) document.startViewTransition(swap); else swap();
  shown = i;
}

// Shown when the 75 minutes are over (desktop): the whole lunch in numbers, each tied to the question.
export function renderEnd(el) {
  el.dataset.end = '1';
  shell(el); moveBar(el, -1);
  const stage = el.querySelector('.stage');
  stage.innerHTML = `<div class="card step">
      <div class="phase">Block 1 done · Block 2 ready · 12:22</div>
      <h2>170 fed in 18.75 minutes. Four times over: 680 in 75.</h2>
      <table class="truths">
        <tr><td>500 kcal</td><td>Every student got one bowl of about 505 kcal with at least 30 g protein, 10 g fibre and 10 g fat, from a menu of three</td></tr>
        <tr><td>9 minutes</td><td>4 blocks of 170, each with 9 uninterrupted minutes plus 3 minutes extra</td></tr>
        <tr><td>No queues</td><td>18 sealed boxes per block (72 a day) flown to tables by 6 drones; 0 minutes queueing or paying (pre-ordered, paid in tuition)</td></tr>
        <tr><td>Sanitised</td><td>Compostable bowls, so 0 dishes washed; 18 table wipes per block (72 a day), a touch-free sanitiser at every door, food held at 63 °C or more, UV-C in the ring</td></tr>
        <tr><td>Enclosed</td><td>One dome, 180 seats, 4 doors, fresh air in low and out through the roof</td></tr>
      </table>
      <p class="go">Press <kbd>R</kbd> to replay</p>
    </div>`;
  el.hidden = false; enter(stage);
}
