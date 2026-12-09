// 6 staff wipe tables during the changeover (staffJobs: 75 s per table, first job in the previous exit).
import { staffJobs, tables, toWorld } from '../sim/schedule.js';
import { instanced } from './instancing.js';

export function makeStaff(assets, parent) {
  const jobs = staffJobs(), T = Object.fromEntries(tables().map(t => [t.letter, t]));
  const set = instanced(assets.staff, 6, parent);
  return {
    update(local, block, done) {
      set.begin();
      for (let s = 1; s <= 6; s++) {
        // a job with a negative start belongs to the previous block's exit (local + 18.75)
        const job = jobs.find(j => j.staff === s && ((local >= j.start && local < j.end) ||
          (block < 3 && local - 18.75 >= j.start && local - 18.75 < j.end)));
        if (done || !job) continue;
        const now = local >= job.start && local < job.end ? local : local - 18.75;
        const k = (now - job.start) / (job.end - job.start), t = T[job.table];
        // works down one long side, then back along the other
        const x = -1.7 + 3.4 * (k < 0.5 ? k * 2 : 2 - k * 2), side = k < 0.5 ? -1 : 1;
        set.add(toWorld(t, [x, side * 0.95]), (t.deg * Math.PI) / 180 + (side < 0 ? Math.PI : 0));
      }
      set.end();
    },
  };
}
