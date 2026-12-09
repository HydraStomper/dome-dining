// Seats, doors, walking paths and drone trips. Layout matches blender/dome.blend.
// Coordinates are web (Y-up, metres): x = blender x, z = -blender y.
const rad = d => (d * Math.PI) / 180;
export const at = (r, deg, y = 0) => [r * Math.cos(rad(deg)), y, -r * Math.sin(rad(deg))];

export const DOORS = [-90, 0, 90, 180].map((deg, i) => ({ n: i + 1, deg, pos: at(29.6, deg) }));

// Outer ring A-J (A beside Door 1), inner ring K-R.
const LAYOUT = [
  ...Array.from({ length: 10 }, (_, k) => [String.fromCharCode(65 + k), 23.5, -72 + k * 36]),
  ...Array.from({ length: 8 }, (_, k) => [String.fromCharCode(75 + k), 14.5, -67.5 + k * 45]),
];
// 180 seats for 170 students. With nearest doors, Doors 1 and 3 serve only 40 seats each,
// so the 10 spare seats sit on Door 2 and Door 4 tables: doors get 40 / 45 / 40 / 45.
export const SPARE = new Set(['B10', 'C10', 'D10', 'L10', 'M10', 'G10', 'H10', 'I10', 'P10', 'Q10']);

const nearestDoor = p =>
  DOORS.reduce((b, d) => (Math.hypot(d.pos[0] - p[0], d.pos[2] - p[2]) < Math.hypot(b.pos[0] - p[0], b.pos[2] - p[2]) ? d : b)).n;

export const tables = () =>
  LAYOUT.map(([letter, r, deg]) => { const pos = at(r, deg); return { letter, deg, pos, door: nearestDoor(pos) }; });

// Seat i (1-10) in table space: x along the table, side -1 for seats 1-5, +1 for 6-10.
export const seatLocal = i => [-1.76 + 0.88 * ((i - 1) % 5), i <= 5 ? -0.8 : 0.8];
export const toWorld = (t, [lx, ly], y = 0) => {
  const a = rad(t.deg), bx = t.pos[0], by = -t.pos[2];
  return [bx + lx * Math.cos(a) - ly * Math.sin(a), y, -(by + lx * Math.sin(a) + ly * Math.cos(a))];
};

export function seats() {
  return tables().flatMap(t => Array.from({ length: 10 }, (_, k) => {
    const seat = k + 1, code = t.letter + seat;
    // Same as Blender: chairs on the +side face the table at the table's yaw, the other side turned 180 deg.
    // three.js rotation.y equals Blender's Z rotation; the student model faces +Z.
    const yaw = rad(t.deg) + (seat <= 5 ? Math.PI : 0);
    return { table: t.letter, seat, code, door: t.door, occupied: !SPARE.has(code), pos: toWorld(t, seatLocal(seat)), yaw };
  }));
}

// 6 drones x 3 trips of 1.2 sim-min; the box lands halfway through each trip.
export const TRIP = 1.2;
export function droneTrips() {
  return tables().map((t, i) => {
    const drone = (i % 6) + 1, start = Math.floor(i / 6) * TRIP;
    return { table: t.letter, drone, start, land: start + TRIP / 2, end: start + TRIP };
  });
}

// Outside -> through the door -> just inside -> beside the table, on the seat's side -> the seat.
export function pathFor(s) {
  const d = DOORS[s.door - 1], t = tables().find(x => x.letter === s.table);
  const [lx, ly] = seatLocal(s.seat);
  return [at(32, d.deg), d.pos, at(28, d.deg), toWorld(t, [lx, ly * 1.9]), s.pos];
}

// 6 staff, 3 tables each, 75 s per table (spray, 30 s contact time, wipe).
// Staff k wipes tables k, k+6, k+12: the same order the drones land, so each table is clean
// before its box arrives. The first table starts at -0.75, during the previous block's exit,
// once that table's students have gone (block 1 starts with tables cleaned before lunch).
export const WIPE = 1.25;
export function staffJobs() {
  const L = tables().map(t => t.letter);
  return L.map((table, i) => {
    const staff = (i % 6) + 1, start = -0.75 + Math.floor(i / 6) * WIPE;
    return { staff, table, start, end: start + WIPE };
  });
}

// Walking: 1.3 m/s. Each door lets its students in one after another across Enter (3.75-5.25),
// so the last one still sits by 5.25; Exit (17.25-18.75) runs the same order back out.
export const WALK = 1.3;
const pathLength = p => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[2] - p[i][2]), 0);
export function crowdTimes() {
  const used = seats().filter(s => s.occupied);
  return DOORS.flatMap(d => {
    const mine = used.filter(s => s.door === d.n).map(s => ({ ...s, walk: pathLength(pathFor(s)) / WALK / 60 }));
    const slack = 1.5 - Math.max(...mine.map(s => s.walk)), n = mine.length;
    return mine.map((s, q) => {
      const depart = 3.75 + (q / n) * slack, leave = 17.25 + (q / n) * slack;
      return { ...s, depart, arrive: depart + s.walk, leave, out: leave + s.walk };
    });
  });
}
