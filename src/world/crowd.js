// 169 students (A7 is the player): walk in through their door, sit, eat, walk out. Driven by crowdTimes().
import * as THREE from 'three';
import { crowdTimes, pathFor } from '../sim/schedule.js';
import { instanced } from './instancing.js';

const SKIN = [[0.62, 0.42, 0.30], [0.80, 0.60, 0.47], [0.40, 0.24, 0.15], [0.22, 0.13, 0.08]];
const HAIR = [[0.05, 0.035, 0.025], [0.18, 0.10, 0.05], [0.012, 0.01, 0.01], [0.42, 0.28, 0.13]];
const STYLES = ['short', 'bob', 'pony', 'bun'];
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function along(path, t) {             // point and heading at fraction t of a polyline
  const seg = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[2] - path[i][2]));
  let d = t * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const a = path[i], b = path[i + 1], k = Math.min(1, d / (seg[i] || 1));
      return { pos: [a[0] + (b[0] - a[0]) * k, 0, a[2] + (b[2] - a[2]) * k], yaw: Math.atan2(b[0] - a[0], b[2] - a[2]) };
    }
    d -= seg[i];
  }
}

export function makeCrowd(assets, parent) {
  const people = crowdTimes().filter(p => p.code !== 'A7').map(p => ({ ...p, path: pathFor(p), h: hash(p.code) }));
  const near = people.filter(p => p.table === 'A'), far = people.filter(p => p.table !== 'A');
  const seatedNear = instanced(assets.student_seated_mid, near.length, parent);
  const seatedFar = instanced(assets.student_seated_far, far.length, parent);
  const walkers = instanced(assets.student_walk, people.length, parent);
  // hair.glb holds hair_<style> (near) and hair_<style>_far, built around the head centre
  const hairMesh = name => { let m; assets.hair.traverse(o => { if (o.isMesh && o.name.replace(/\d+$/, '') === name) m = o; }); return new THREE.Group().add(m.clone()); };
  const hairNear = Object.fromEntries(STYLES.map(st => [st, instanced(hairMesh(`hair_${st}`), near.length, parent)]));
  const hairFar = Object.fromEntries(STYLES.map(st => [st, instanced(hairMesh(`hair_${st}_far`), people.length, parent)]));
  const sets = [seatedNear, seatedFar, walkers, ...Object.values(hairNear), ...Object.values(hairFar)];
  for (const p of people) {
    p.tints = { Skin1: new THREE.Color().setRGB(...SKIN[p.h % 4]), Hair1: new THREE.Color().setRGB(...HAIR[(p.h >> 3) % 4]) };
    p.set = p.table === 'A' ? seatedNear : seatedFar;
    p.style = STYLES[(p.h >> 6) % 4];
    p.hairSeated = (p.table === 'A' ? hairNear : hairFar)[p.style];
  }
  // head centre in the model (three.js axes): 2 cm forward, 1.16 m up seated, 1.60 m walking
  const headAt = (pos, yaw, up, s) => [pos[0] + 0.02 * s * Math.sin(yaw), pos[1] + up * s, pos[2] + 0.02 * s * Math.cos(yaw)];

  return {
    people,
    // returns how many students are inside right now (for the crowd murmur)
    update(local, done, now = 0) {
      let inside = 0;
      for (const x of sets) x.begin();
      for (const p of people) {
        if (done) continue;
        if (local >= p.arrive && local < p.leave) {
          const sc = 0.94 + (p.h % 11) / 100;
          // while eating, each student leans in and sways a little on their own rhythm, so the room is alive
          const eating = local >= 5.25 && local < 14.25, ph = (p.h % 97) / 15.4;
          const bob = eating ? 0.012 * Math.sin(now * 2.1 + ph) : 0, yaw = p.yaw + (eating ? 0.05 * Math.sin(now * 0.7 + ph) : 0);
          const pos = [p.pos[0], bob, p.pos[2]];
          p.set.add(pos, yaw, sc, p.tints);
          p.hairSeated.add(headAt(pos, yaw, 1.16, sc), yaw, sc, p.tints);
          inside++;
        }
        let t = null, path = p.path;
        if (local >= p.depart && local < p.arrive) t = (local - p.depart) / p.walk;
        if (local >= p.leave && local < p.out) { t = (local - p.leave) / p.walk; path = [...p.path].reverse(); }
        if (t != null) { const a = along(path, t); walkers.add(a.pos, a.yaw, 1, p.tints); hairFar[p.style].add(headAt(a.pos, a.yaw, 1.60, 1), a.yaw, 1, p.tints); inside++; }
      }
      for (const x of sets) x.end();
      return inside;
    },
  };
}
