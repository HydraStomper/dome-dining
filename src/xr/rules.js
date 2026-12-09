// Pure decisions for the VR player, kept out of the WebXR code so they can be unit-tested:
// what you scoop, when food reaches your mouth, where you may stand, the sanitisers, the phone's data.
import { MEALS, totals, eatingMinutes } from '../sim/nutrition.js';
import { tables, DOORS } from '../sim/schedule.js';
import { groupAt } from '../sim/timeline.js';

const left = (meal, id) => MEALS[meal.meal].items.find(m => m.id === id).bites - meal.eaten[id];

// Bowl-local hand position (three.js x, z) -> food under it. Every bowl uses the same layout:
// three toppings in sectors (Blender 95-205, 215-325, 335-85 deg) over a base (rice or pasta).
export function scoopItem(x, z, meal) {
  const { sectors: [a, b, c], base } = MEALS[meal.meal];
  const deg = ((Math.atan2(-z, x) * 180) / Math.PI + 360) % 360, r = Math.hypot(x, z);
  let id = base;
  if (r >= 0.015) id = deg >= 95 && deg < 205 ? a : deg >= 215 && deg < 325 ? b : deg >= 335 || deg < 85 ? c : base;
  if (left(meal, id) > 0) return id;
  if (left(meal, base) > 0) return base;
  return [a, b, c].find(k => left(meal, k) > 0) ?? null;
}

// Bowl base sits on the table top; the food is 4-6 cm up, the rim 8.5 cm across.
export const inBowl = (p, base) => Math.hypot(p[0] - base[0], p[2] - base[2]) < 0.085 && p[1] - base[1] > 0 && p[1] - base[1] < 0.12;

// Mouth: within 18 cm of the eyes and 3-20 cm below them (works whichever way the head faces).
export const atMouth = (p, head) => {
  const dy = p[1] - head[1];
  return Math.hypot(p[0] - head[0], dy, p[2] - head[2]) < 0.18 && dy < -0.03 && dy > -0.2;
};

// Walkable floor: between the core (r 7) and the wall (r 30), not on a table top.
export function canStand(x, z) {
  const r = Math.hypot(x, z);
  if (r < 7.6 || r > 29.2) return false;
  return !tables().some(t => {
    const a = (t.deg * Math.PI) / 180, bx = x - t.pos[0], by = -z + t.pos[2];   // Blender-space offset
    const lx = bx * Math.cos(a) + by * Math.sin(a), ly = -bx * Math.sin(a) + by * Math.cos(a);
    return Math.abs(lx) < 2.25 && Math.abs(ly) < 0.55;
  });
}

// One touch-free sanitiser just inside each door, 0.75 m to the side of the queue (as in Blender).
export const SANITISERS = DOORS.map(d => {
  const a = (d.deg * Math.PI) / 180, bx = 28.6 * Math.cos(a) - 0.75 * Math.sin(a), by = 28.6 * Math.sin(a) + 0.75 * Math.cos(a);
  return [bx, 1.0, -by];
});
// A compost bin beside each door, 2.25 m to the other side of the doorway (as in Blender).
export const BINS = DOORS.map(d => {
  const a = (d.deg * Math.PI) / 180, bx = 29.25 * Math.cos(a) + 2.25 * Math.sin(a), by = 29.25 * Math.sin(a) - 2.25 * Math.cos(a);
  return [bx, 0.9, -by];
});
export const atBin = p => p[1] < 1.4 && BINS.some(b => Math.hypot(p[0] - b[0], p[2] - b[2]) < 0.5);

export const atSanitiser = p => p[1] > 0.8 && p[1] < 1.05 && SANITISERS.some(s => Math.hypot(p[0] - s[0], p[2] - s[2]) < 0.12);

const mmss = min => { const s = Math.max(0, Math.round(min * 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// Everything the phone screen shows at sim minute t (the player eats in block 1).
export function phoneView(t, meal, flags) {
  const ph = groupAt(t);
  return {
    seat: 'A7', table: 'A', door: 1, phase: ph.phase, grade: ph.grade,
    meal: meal.meal, mealName: MEALS[meal.meal].name, locked: meal.first != null,   // can't change meal after the first bite
    clock: t,
    countdown: ph.block === 0 && ph.local < 3.75 ? mmss(3.75 - ph.local) : null,
    eatingLeft: meal.first == null ? null : mmss(9 - (t - meal.first)),
    checks: [t >= 0.6, !!flags.sanitised, !!flags.seated, !!flags.returned],   // box on table A lands at 0.6
    summary: mealSummary(meal),
    totals: totals(meal),
  };
}

// What the phone shows when you finish: time from first to last bite, and each nutrient against the question's target.
const TARGET = { kcal: 500, protein: 30, fibre: 10, fat: 10 };
export function mealSummary(meal) {
  const t = totals(meal), done = MEALS[meal.meal].items.every(it => !it.bites || meal.eaten[it.id] >= it.bites);
  return { done, totals: t, time: mmss(eatingMinutes(meal)), met: Object.fromEntries(Object.keys(TARGET).map(k => [k, t[k] >= TARGET[k] * 0.98])) };
}

// VR speed button: real time, then 10x and 30x for a quick demo.
export const nextSpeed = s => ({ 1: 10, 10: 30 })[s] ?? 1;

// The one next thing to do, shown on the VR wrist panel.
export function nextTodo(p) {
  if (!p.sanitised) return 'Sanitise your hands at Door 1';
  if (!p.seated) return 'Walk to your seat A7';
  if (p.meal.first == null) return 'Pick your meal on the phone, then eat';
  if (!mealSummary(p.meal).done) return 'Eat: your 9 minutes, no rush';
  if (!p.returned) return 'Lid on, bowl in the compost bin';
  return 'All done: 500 kcal in, nothing wasted';
}
