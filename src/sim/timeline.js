// Sim time (minutes since lunch starts) -> block, grade and phase. 4 blocks x 18.75 min = 75 min.
export const BLOCK = 18.75;
export const PHASES = [
  ['deliver', 0], ['enter', 3.75], ['eat', 5.25], ['buffer', 14.25], ['exit', 17.25],
];

export const gradeOrder = (week = 0) => {
  const g = [9, 10, 11, 12], k = ((week % 4) + 4) % 4;
  return [...g.slice(k), ...g.slice(0, k)];
};

export function phaseAt(simMin, week = 0) {
  const t = Math.max(0, simMin);
  if (t >= BLOCK * 4) return { block: 3, grade: gradeOrder(week)[3], phase: 'done', local: BLOCK };
  const block = Math.floor(t / BLOCK), local = t - block * BLOCK;
  let phase = PHASES[0][0];
  for (const [name, start] of PHASES) if (local >= start) phase = name;
  return { block, grade: gradeOrder(week)[block], phase, local };
}

// The presentation shows Block 1 (the other three repeat it), then the turnover: staff wipe and drones land
// Block 2's boxes. After that delivery, the show is "done".
export const SHOW_END = BLOCK + PHASES[1][1];
export const groupAt = t => (t >= SHOW_END ? { block: 1, grade: gradeOrder()[1], phase: 'done', local: PHASES[1][1] } : phaseAt(t));
