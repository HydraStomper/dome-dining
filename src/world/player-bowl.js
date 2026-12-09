// The player's own detailed bowl at A7, merged per material (about 10 draw calls instead of 85) but
// remembering where each food piece starts, so eaten pieces disappear one by one. One per meal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fraction, totals, mealTotals } from '../sim/nutrition.js';

// material -> the item whose eaten fraction removes its pieces ('all' = overall kcal); base = the bed that sinks
const EATS = {
  tawook: { map: { ChickenGrill: 'chicken', Chickpea: 'chickpeas', Cucumber: 'salad', CucumberSkin: 'salad', Tomato: 'salad', Parsley: 'all' }, base: ['Rice', 'rice'] },
  dal:    { map: { DalOrange: 'lentils', Yoghurt: 'yoghurt', Spinach: 'greens', Tomato: 'greens', Parsley: 'all' }, base: ['Rice', 'rice'] },
  pasta:  { map: { TurkeyBrown: 'turkey', SauceRed: 'sauce', Parmesan: 'parmesan', Penne: 'pasta', Parsley: 'all' }, base: ['PastaBed', 'pasta'] },
};

export function makePlayerBowl(root, meal) {
  const groups = new Map();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const k = o.material.name;
    if (!groups.has(k)) groups.set(k, { m: o.material, g: [] });
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    groups.get(k).g.push(geo.index ? geo.toNonIndexed() : geo);
  });
  const bowl = new THREE.Group(), parts = {};
  for (const [name, { m, g }] of groups) {
    // mergeGeometries needs identical attributes: keep position/normal, and uv only if every piece has one
    const keepUv = g.every(x => x.attributes.uv);
    for (const x of g) for (const a of Object.keys(x.attributes)) if (!(a === 'position' || a === 'normal' || (a === 'uv' && keepUv))) x.deleteAttribute(a);
    const merged = mergeGeometries(g);
    const ends = []; let n = 0;
    for (const x of g) ends.push((n += x.attributes.position.count));      // vertex count after each piece
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = true;
    bowl.add(mesh); parts[name] = { mesh, ends };
  }
  const { map, base: [baseMat, baseItem] } = EATS[meal];
  return {
    bowl,
    // Show only the pieces not yet eaten; the base (rice or pasta bed) sinks as it is eaten.
    show(state) {
      if (state.meal !== meal) return;
      const kcalLeft = 1 - totals(state).kcal / mealTotals(meal).kcal;
      for (const [name, id] of Object.entries(map)) {
        const p = parts[name]; if (!p) continue;
        const keep = Math.round(p.ends.length * (id === 'all' ? kcalLeft : 1 - fraction(state, id)));
        p.mesh.geometry.setDrawRange(0, keep ? p.ends[keep - 1] : 0);
      }
      if (parts[baseMat]) parts[baseMat].mesh.scale.y = 1 - 0.85 * fraction(state, baseItem);
    },
  };
}
