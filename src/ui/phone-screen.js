// The phone's live screen, drawn on a canvas in the design/phone-app.html style and used as the
// 3D phone's screen texture. Three tabs: Today, Meal, Eating. Redraws only when the content changes.
import * as THREE from 'three';
import { MEALS, mealTotals } from '../sim/nutrition.js';

const W = 1024, H = 2288, S = W / 368;   // 2x the old 512 px so small text stays sharp in the headset; design is 368 x 822 points
const C = { stone: '#F2EDE4', card: '#FAF7F1', ink: '#1A1E23', ink2: '#3B4048', ink3: '#5B5F66', glass: '#1F5F94', ok: '#22704A', line: '#E2DACB', dark: '#14171B' };
export const TABS = ['menu', 'today', 'meal', 'eating'];
const MENU = Object.keys(MEALS), ROW = { top: 150, h: 150, gap: 12 };   // menu cards, in design points
const TARGET = { kcal: 500, protein: 30, fibre: 10, fat: 10 };

export function makePhoneScreen() {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;   // glTF UVs: v = 0 at the top
  tex.anisotropy = 8;
  let last = '';
  const font = (px, w = 500) => (g.font = `${w} ${px * S}px -apple-system, system-ui, Roboto, sans-serif`);
  const text = (s, x, y, px, w, col, align = 'left') => { font(px, w); g.fillStyle = col; g.textAlign = align; g.fillText(s, x * S, y * S); };
  const rect = (x, y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x * S, y * S, w * S, h * S, r * S); g.fill(); };
  const check = (x, y, on) => {
    g.lineWidth = 2 * S; g.strokeStyle = on ? C.ok : '#CFC6B4'; g.fillStyle = on ? C.ok : 'transparent';
    g.beginPath(); g.arc(x * S, y * S, 11 * S, 0, 7); on ? g.fill() : g.stroke();
    if (on) { g.strokeStyle = '#fff'; g.beginPath(); g.moveTo((x - 5) * S, y * S); g.lineTo((x - 1) * S, (y + 4) * S); g.lineTo((x + 6) * S, (y - 4) * S); g.stroke(); }
  };

  function draw(v, tab) {
    const dark = tab === 'eating';
    g.fillStyle = dark ? C.dark : C.stone; g.fillRect(0, 0, W, H);
    const fg = dark ? '#F2EDE4' : C.ink, fg2 = dark ? '#AFC0CF' : C.ink2;
    // status bar and island
    const m = 12 * 60 + Math.floor(Math.max(0, v.clock));
    text(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, 34, 38, 16, 600, fg);
    rect(124, 14, 120, 34, 17, '#000');
    if (tab === 'menu') {
      text("Today's menu", 22, 104, 34, 700, C.ink);
      text(v.locked ? 'Locked after your first bite' : 'Tap a meal · pre-ordered · paid in tuition', 22, 130, 15, 400, C.ink3);
      MENU.forEach((id, i) => {
        const y = ROW.top + i * (ROW.h + ROW.gap), on = id === v.meal, m = MEALS[id], t = mealTotals(id);
        rect(16, y, 336, ROW.h, 22, on ? '#E4EDF6' : C.card);
        if (on) { g.lineWidth = 2.5 * S; g.strokeStyle = C.glass; g.beginPath(); g.roundRect(16 * S, y * S, 336 * S, ROW.h * S, 22 * S); g.stroke(); }
        text(m.name, 34, y + 40, 20, 700, C.ink);
        text(m.tags.join(' · '), 34, y + 64, 14, 500, C.ok);
        text(`${Math.round(t.kcal)} kcal · ${t.protein.toFixed(1)} g protein`, 34, y + 96, 15, 400, C.ink2);
        text(`${t.fibre.toFixed(1)} g fibre · ${t.fat.toFixed(1)} g fat`, 34, y + 118, 15, 400, C.ink2);
        if (on) check(326, y + 34, true);
      });
    } else if (tab === 'today') {
      text('Today', 22, 104, 34, 700, C.ink);
      text('Block 1 · 12:00–12:19', 22, 130, 15, 400, C.ink3);
      rect(16, 148, 336, 150, 22, C.card);
      text(v.seat, 34, 240, 76, 700, C.ink);
      text(`Table ${v.table}, seat 7`, 34, 270, 15, 400, C.ink2); text(`Enter by Door ${v.door}`, 34, 290, 15, 600, C.ink2);
      rect(16, 312, 336, 104, 22, C.card);
      text(v.countdown ? 'Doors open in' : v.phase === 'eat' ? 'Eating time' : 'Now', 34, 344, 15, 400, C.ink2);
      text(v.countdown || (v.eatingLeft ? `${v.eatingLeft} left` : { deliver: 'Delivering', enter: 'Walk in', eat: 'Eat', buffer: 'Extra time', exit: 'Leave by Door 1', done: 'Lunch over' }[v.phase]), 34, 392, 40, 700, C.ink);
      text('Before you eat', 22, 452, 15, 600, C.ink2);
      rect(16, 466, 336, 254, 22, C.card);
      [['Meal on your table', 'Box A · sealed · 66 °C'], ['Sanitise your hands', 'Touch-free station at Door 1'], ['Sit at A7', 'Your 9 minutes start at your first bite'], ['Bowl in the compost bin', 'Lid on, beside Door 1 on the way out']]
        .forEach(([a, b], i) => { const y = 498 + i * 62; check(48, y + 6, v.checks[i]); text(a, 72, y, 17, 500, C.ink); text(b, 72, y + 22, 13.5, 400, C.ink3); });
    } else if (tab === 'meal') {
      text('Your meal', 22, 104, 34, 700, C.ink);
      text(`${v.mealName} · pre-ordered · paid in tuition`, 22, 130, 15, 400, C.ink3);
      rect(16, 150, 336, 330, 22, C.card);
      const rows = [['Energy', 'kcal', 0], ['Protein', 'protein', 1], ['Fibre', 'fibre', 1], ['Fat', 'fat', 1]];
      rows.forEach(([label, k, dp], i) => {
        const y = 192 + i * 74, val = v.totals[k], unit = k === 'kcal' ? ' kcal' : ' g';
        text(label, 34, y, 16, 600, C.ink);
        text(`${val.toFixed(dp)} / ${TARGET[k]}${unit}`, 334, y, 15, 500, C.ink2, 'right');
        rect(34, y + 14, 300, 10, 5, '#E8E1D4');
        rect(34, y + 14, Math.max(0, Math.min(1, val / TARGET[k])) * 300, 10, 5, C.glass);
      });
      text('Fills up with every bite you take.', 34, 470, 13.5, 400, C.ink3);
      MEALS[v.meal].items.forEach((it, i) => text(it.name, 34, 530 + i * 26, 14, 400, C.ink2));
    } else {
      if (v.summary.done) {   // finished: how long it took, and each nutrient against the question's target
        text('Finished', 22, 104, 15, 500, '#AFC0CF');
        text(v.summary.time, 184, 250, 96, 700, '#F2EDE4', 'center');
        text('from first bite to last', 184, 290, 16, 400, '#AFC0CF', 'center');
        [['Energy', 'kcal', 500, ' kcal', 0], ['Protein', 'protein', 30, ' g', 1], ['Fibre', 'fibre', 10, ' g', 1], ['Fat', 'fat', 10, ' g', 1]].forEach(([l, k, tg, u, dp], i) => {
          const y = 360 + i * 56, ok = v.summary.met[k];
          text(l, 40, y, 18, 600, '#F2EDE4');
          text(`${v.summary.totals[k].toFixed(dp)}${u} / ${tg}${u}`, 300, y, 16, 500, ok ? '#7FD3A0' : '#E9A23B', 'right');
          if (ok) check(326, y - 6, true);
        });
        text(v.checks[3] ? 'Bowl composted. Thank you.' : 'Lid on, bowl in the compost bin', 184, 610, 16, 500, '#AFC0CF', 'center');
      } else {
      text('Eating · notifications paused', 22, 104, 15, 500, '#AFC0CF');
      text(v.eatingLeft || '9:00', 184, 330, 110, 700, '#F2EDE4', 'center');
      text(v.eatingLeft ? 'left of your 9 minutes' : 'starts at your first bite', 184, 370, 16, 400, '#AFC0CF', 'center');
      const k = v.eatingLeft ? 1 - (+v.eatingLeft.split(':')[0] * 60 + +v.eatingLeft.split(':')[1]) / 540 : 0;
      rect(40, 410, 288, 8, 4, '#2A3138'); rect(40, 410, 288 * k, 8, 4, '#6F9CC6');
      text(`${Math.round(v.totals.kcal)} kcal eaten so far`, 184, 470, 16, 500, '#F2EDE4', 'center');
      }
    }
    // tab bar
    g.fillStyle = dark ? '#1E2329' : '#EAE3D6'; g.fillRect(0, 740 * S, W, 82 * S);
    TABS.forEach((t, i) => text(t[0].toUpperCase() + t.slice(1), 46 + i * 92, 784, 14, t === tab ? 700 : 500, t === tab ? (dark ? '#9CC3E6' : C.glass) : fg2, 'center'));
    rect(119, 806, 130, 5, 3, dark ? '#F2EDE4' : C.ink);
  }

  return {
    texture: tex, tabs: TABS,
    update(view, tab) {
      const key = JSON.stringify([view, tab]);
      if (key === last) return;
      last = key; draw(view, tab); tex.needsUpdate = true;
    },
    // screen uv (u right, v down from the top) -> tab index, or -1
    // screen uv (u right, v down from the top) -> { tab } for the tab bar, { meal } for a menu card, or null
    hitAt(u, v, tab) {
      if (v > 740 / 822) return { tab: Math.min(TABS.length - 1, Math.floor(u * TABS.length)) };
      if (tab === 'menu') {
        const y = v * 822, i = Math.floor((y - ROW.top) / (ROW.h + ROW.gap));
        if (i >= 0 && i < MENU.length && y - ROW.top - i * (ROW.h + ROW.gap) < ROW.h) return { meal: MENU[i] };
      }
      return null;
    },
  };
}
