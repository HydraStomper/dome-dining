// Drones drop out of the heated ring, fly one sealed box to each table, and return.
// Boxes stay on the table until eating starts; each student's bowl appears when they sit.
import { droneTrips, tables, at, toWorld, seatLocal, TRIP } from '../sim/schedule.js';
import { instanced } from './instancing.js';

const TABLE_TOP = 0.766, BOX_H = 0.17, CRUISE = 12, BAY_Y = 13.2 - 0.19;
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function makeDelivery(assets, parent, people) {
  const trips = droneTrips(), T = Object.fromEntries(tables().map(t => [t.letter, t]));
  const drones = instanced(assets.drone, 6, parent), boxes = instanced(assets.box, 18, parent);
  // the crowd ate a mix of the three meals they pre-ordered (chosen from each seat's hash)
  const bowlSets = [assets.bowl, assets.bowl_dal, assets.bowl_pasta].map(b => instanced(b, people.length, parent));
  for (const p of people) p.bowlSet = bowlSets[(p.h >> 9) % 3];
  const bay = d => { const deg = (d - 1) * 60 + 30; return { pos: at(9, deg, BAY_Y), yaw: (deg * Math.PI) / 180 + Math.PI / 2 }; };
  const bowlAt = p => toWorld(T[p.table], [seatLocal(p.seat)[0], p.seat <= 5 ? -0.33 : 0.33], TABLE_TOP);

  // Where is drone d at block time t?  Returns { pos, yaw, carrying: trip or null }.
  function droneAt(d, t) {
    const mine = trips.filter(x => x.drone === d);
    const trip = mine.find(x => t >= x.start && t < x.end);
    const home = bay(d);
    if (!trip) return { ...home, carrying: mine.find(x => x.start > t) || null };
    const tb = T[trip.table], over = [tb.pos[0], CRUISE, tb.pos[2]], down = [tb.pos[0], TABLE_TOP + BOX_H, tb.pos[2]];
    const hover = [home.pos[0], CRUISE, home.pos[2]], yaw = (tb.deg * Math.PI) / 180;
    const k = (t - trip.start) / TRIP;   // 0..1; box lands at 0.5
    const legs = [[0, home.pos, hover], [0.1, hover, over], [0.35, over, down], [0.5, down, over], [0.65, over, hover], [0.9, hover, home.pos], [1]];
    for (let i = 0; i < legs.length - 1; i++) if (k < legs[i + 1][0]) {
      const u = ease((k - legs[i][0]) / (legs[i + 1][0] - legs[i][0]));
      return { pos: lerp(legs[i][1], legs[i][2], u), yaw: k < 0.5 ? yaw : home.yaw, carrying: k < 0.5 ? trip : null, flying: true };
    }
    return { ...home, carrying: null };
  }

  return {
    // where drone d is right now (the presenter camera follows one)
    track(d, local, done) { return (done ? bay(d) : droneAt(d, local)).pos; },
    update(local, done) {
      const flying = [];   // positions of drones in the air (for the hum)
      drones.begin(); boxes.begin(); bowlSets.forEach(b => b.begin());
      for (let d = 1; d <= 6; d++) {
        const s = done ? { ...bay(d), carrying: null } : droneAt(d, local);
        drones.add(s.pos, s.yaw);
        if (s.flying) flying.push(s.pos);
        if (s.carrying) boxes.add([s.pos[0], s.pos[1] - BOX_H, s.pos[2]], s.yaw);
      }
      if (!done) {
        for (const x of trips) if (local >= x.land && local < 5.25) { const tb = T[x.table]; boxes.add([tb.pos[0], TABLE_TOP, tb.pos[2]], (tb.deg * Math.PI) / 180); }
        for (const p of people) if (local >= p.arrive && local < p.leave) p.bowlSet.add(bowlAt(p), p.yaw);
      }
      drones.end(); boxes.end(); bowlSets.forEach(b => b.end());
      return flying;
    },
  };
}
