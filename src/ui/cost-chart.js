// Cumulative cost over 10 years, drones vs. delivery staff, as an SVG string.
// Used by the pitch screen (dark) and the printed investor handout (light).
import { COST, curves, breakEven } from '../sim/costs.js';

export const money = v => (v < 0 ? '−' : '') + (Math.abs(v) >= 1000 ? `$${Math.round(Math.abs(v) / 1000)}k` : `$${Math.round(Math.abs(v))}`);

export function costChart({ dark = true, width = 900, height = 330 } = {}) {
  const ink = dark ? '#E4DDD0' : '#1A1E23', mute = dark ? '#8f8a80' : '#6B6F76', grid = dark ? 'rgba(242,237,228,.12)' : '#E2DACB';
  const PEOPLE = '#E9A23B', DRONES = dark ? '#9CC3E6' : '#1F5F94';
  const Y = 10, main = curves(Y), two = curves(Y, { ...COST, workers: 2 }), be = breakEven(Y), be2 = breakEven(Y, { ...COST, workers: 2 });
  const top = 360000, L = 58, R = 150, T = 14, B = 34, w = width - L - R, h = height - T - B;
  const x = yr => L + (yr / Y) * w, y = v => T + h - (v / top) * h;
  const path = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const at = (arr, t) => { const i = Math.floor(t); return arr[i] + (arr[i + 1] - arr[i]) * (t - i); };
  let s = `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Cumulative cost over 10 years: delivery staff reach ${money(main.people[Y])}, drones ${money(main.drones[Y])}; drones break even after ${be.toFixed(1)} years" style="font:13px -apple-system,system-ui,sans-serif">`;
  for (let v = 0; v <= top; v += 60000) s += `<line x1="${L}" x2="${L + w}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}"/><text x="${L - 8}" y="${y(v) + 4}" fill="${mute}" text-anchor="end">${money(v)}</text>`;
  for (let yr = 0; yr <= Y; yr += 2) s += `<text x="${x(yr)}" y="${T + h + 22}" fill="${mute}" text-anchor="middle">${yr ? `Year ${yr}` : 'Buy'}</text>`;
  s += `<path class="late" d="${path(two.people)}" fill="none" stroke="${PEOPLE}" stroke-width="2" stroke-dasharray="5 5" opacity=".7"/>`;
  s += `<path class="ln" pathLength="1" d="${path(main.people)}" fill="none" stroke="${PEOPLE}" stroke-width="3.5"/>`;   // pathLength lets CSS draw it in
  s += `<path class="ln" pathLength="1" d="${path(main.drones)}" fill="none" stroke="${DRONES}" stroke-width="3.5"/>`;
  // end labels
  const lab = (v, col, a, b) => `<text class="late" x="${L + w + 10}" y="${y(v) + 4}" fill="${col}" font-weight="700">${a}</text><text class="late" x="${L + w + 10}" y="${y(v) + 20}" fill="${mute}">${b}</text>`;
  s += lab(main.people[Y], PEOPLE, `3 staff ${money(main.people[Y])}`, 'wages rise 3.8%/yr');
  s += lab(two.people[Y] + 14000, PEOPLE, `2 staff ${money(two.people[Y])}`, '');
  s += lab(main.drones[Y] - 26000, DRONES, `Drones ${money(main.drones[Y])}`, 'incl. new fleet yr 5');
  // break-even markers
  const dot = (t, arr, col, text, dy) => `<circle class="late" cx="${x(t)}" cy="${y(at(arr, t))}" r="6" fill="${col}"/><text class="late" x="${x(t) + 10}" y="${y(at(arr, t)) + dy}" fill="${ink}" font-weight="600" paint-order="stroke" stroke="${dark ? '#23272c' : '#fff'}" stroke-width="5">${text}</text>`;   // halo keeps the label readable over the lines
  s += dot(be, main.drones, ink, `Break-even: ${be.toFixed(1)} years`, -12);
  if (be2) s += dot(be2, two.drones, mute, `2 staff: ${be2.toFixed(1)} years`, 22);
  return s + '</svg>';
}
