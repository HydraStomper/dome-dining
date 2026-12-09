// Dev only: drives the emulated Quest 2 (iwer) through the VR player's actions and reports what happened.
// Run from the console after clicking ENTER VR on xr-test.html:  await vrtest.all()
import { SANITISERS, BINS } from './src/xr/rules.js';

// Wait for rendered frames, not milliseconds: a throttled browser may draw only a few frames a second,
// and a button pressed and released between two frames is never seen by the app.
const frames = n => new Promise(res => { const f0 = D().renderer.info.render.frame; const tick = () => (D().renderer.info.render.frame - f0 >= n ? res() : setTimeout(tick, 15)); tick(); });
const wait = ms => frames(Math.max(2, Math.ceil(ms / 100)));
const D = () => window.__dome, X = () => window.xrDevice;
const hand = side => X().controllers[side];

// Put a controller so that the app's "tip" (grip + (0,-0.02,-0.07) in grip space) lands on a world point.
// The emulator's grip sits a few cm from the pose we set, so measure the real tip and correct twice.
const gripOf = side => { const r = D().renderer.xr; for (const i of [0, 1]) { const c = r.getController(i); if (c.userData.side === side) return c; } };   // the pointing pose (the app's tip lives there)
async function tipAt(side, world) {
  const { THREE, rig } = D(), want = new THREE.Vector3(...world);
  rig.updateMatrixWorld(true);
  const rq = rig.getWorldQuaternion(new THREE.Quaternion());
  let local = rig.worldToLocal(want.clone().sub(new THREE.Vector3(0, -0.02, -0.07).applyQuaternion(rq)));
  hand(side).quaternion.set(0, 0, 0, 1);
  for (let k = 0; k < 3; k++) {
    hand(side).position.set(local.x, local.y, local.z); await wait(120);
    const g = gripOf(side); if (!g) break;
    g.updateMatrixWorld(true);
    const err = want.clone().sub(g.localToWorld(new THREE.Vector3(0, -0.02, -0.07)));
    if (err.length() < 0.004) break;
    local.add(err.applyQuaternion(rq.clone().invert()));
  }
}
const head = () => { const { THREE, camera } = D(); return camera.getWorldPosition(new THREE.Vector3()); };
const press = async (side, id, ms = 250) => { hand(side).updateButtonValue(id, 1); await wait(ms); hand(side).updateButtonValue(id, 0); await wait(200); };

// Teleport toward a world target (x, z): aim the right controller with the same arc maths the app uses.
async function teleportTo(x, z) {
  const { THREE, rig } = D();
  const h = head(), dx = x - h.x, dz = z - h.z, dist = Math.hypot(dx, dz);
  let best = null;
  for (let p = -60; p <= 45; p += 0.5) {             // pick the pitch whose arc lands closest to the target
    const a = (p * Math.PI) / 180, v = 7, y0 = 1.2;
    const t = (v * Math.sin(a) + Math.sqrt((v * Math.sin(a)) ** 2 + 2 * 9.8 * y0)) / 9.8, range = v * Math.cos(a) * t;
    if (!best || Math.abs(range - dist) < Math.abs(best.range - dist)) best = { p: a, range };
  }
  rig.updateMatrixWorld(true);
  const yawWorld = Math.atan2(-dx, -dz);
  const rigYaw = new THREE.Euler().setFromQuaternion(rig.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(best.p, yawWorld - rigYaw, 0, 'YXZ'));
  const localHead = rig.worldToLocal(h.clone());
  hand('right').position.set(localHead.x + 0.15, 1.2 - rig.position.y, localHead.z);
  hand('right').quaternion.set(q.x, q.y, q.z, q.w);
  hand('right').updateAxes('thumbstick', 0, -1); await wait(400);
  hand('right').updateAxes('thumbstick', 0, 0); await wait(600);
  return { aimed: [x, z], reach: +best.range.toFixed(2), headNow: head().toArray().map(n => +n.toFixed(2)) };
}

const report = [];
const log = (step, ok, detail) => { report.push({ step, ok, ...detail }); return ok; };

// label each controller with its hand once the session has input sources
const label = () => { const r = D().renderer.xr, ss = r.getSession()?.inputSources || []; [0, 1].forEach(i => { const src = ss[i]; if (src) r.getController(i).userData.side = src.handedness; }); };

export const vrtest = {
  report,
  async start() {
    const d = D(); label();
    return log('VR session started outside Door 1', d.renderer.xr.isPresenting, { head: head().toArray().map(n => +n.toFixed(2)), clock: d.desk.state.t });
  },
  async walkToSanitiser() {
    const s = SANITISERS[0];
    const r = await teleportTo(s[0] - 0.6, s[2] - 0.6);
    return log('Teleport inside Door 1', head().z < 29.5, r);
  },
  async sanitise() {
    const s = SANITISERS[0];
    await tipAt('left', [s[0], 0.95, s[2]]); await wait(300);
    return log('Hand under sanitiser', D().player.sanitised, { sanitised: D().player.sanitised });
  },
  async sit() {
    const { seat } = D();
    for (let i = 0; i < 6 && !D().player.seated; i++) {
      const h = head(), dx = seat.pos[0] - h.x, dz = seat.pos[2] - h.z, dist = Math.hypot(dx, dz), step = Math.min(dist, 4.5);
      await teleportTo(h.x + (dx / dist) * step, h.z + (dz / dist) * step);
    }
    const { THREE, camera, bowl } = D();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    const toBowl = bowl.getWorldPosition(new THREE.Vector3()).sub(head()).setY(0).normalize();
    return log('Teleport onto A7 seats you facing the table', D().player.seated && fwd.setY(0).normalize().dot(toBowl) > 0.7,
      { seated: D().player.seated, facingBowl: +fwd.dot(toBowl).toFixed(2), head: head().toArray().map(n => +n.toFixed(2)) });
  },
  async eat(n = 3) {
    const { THREE, bowl } = D(), before = { ...D().player.meal.eaten };
    for (let i = 0; i < n; i++) {
      // chicken sector (Blender 95-205 deg): bowl-local (x, z) = (-0.04, -0.03), 4.5 cm above the bowl base
      await tipAt('right', bowl.localToWorld(new THREE.Vector3(-0.04, 0.045, -0.03)).toArray());
      await wait(200); await press('right', 'trigger');
      const h = head(); await tipAt('right', [h.x, h.y - 0.09, h.z]); await wait(400);
    }
    const after = D().player.meal.eaten;
    const first = Object.keys(after)[0];
    return log(`Scoop and eat ${n} times`, after[first] > before[first], { meal: D().player.meal.meal, before, after });
  },
  async grabBowl() {
    const { THREE, bowl } = D(), start = bowl.getWorldPosition(new THREE.Vector3());
    await tipAt('left', start.clone().add(new THREE.Vector3(0, 0.04, 0)).toArray()); await wait(200);
    hand('left').updateButtonValue('squeeze', 1); await wait(300);
    const lifted = start.clone().add(new THREE.Vector3(0, 0.3, 0));
    await tipAt('left', lifted.toArray()); await wait(400);
    const inHand = bowl.getWorldPosition(new THREE.Vector3()).y - start.y;
    hand('left').updateButtonValue('squeeze', 0); await wait(400);
    const back = bowl.getWorldPosition(new THREE.Vector3()).y;
    return log('Grip lifts the bowl and puts it back on the table', inHand > 0.15 && Math.abs(back - 0.766) < 0.01, { liftedBy: +inHand.toFixed(2), restsAt: +back.toFixed(3) });
  },
  async tapPhone() {
    const { THREE, phone, player } = D(), before = player.tab;
    // Meal tab: middle of the tab bar; screen local x across, z down the screen (top at z = -0.0714)
    const p = phone.localToWorld(new THREE.Vector3(0, 0.0085, 0.0714 - 0.006)).toArray();
    await tipAt('right', p); await wait(300); await tipAt('right', [p[0], p[1] + 0.15, p[2]]); await wait(300);
    return log('Tapping the phone switches tab', player.tab !== before, { before, after: player.tab });
  },
  async laserPhone() {
    // point down at the phone's Meal tab from 40 cm above and pull the trigger
    const { THREE, phone, player, rig } = D(); player.tab = 0;
    const want = phone.localToWorld(new THREE.Vector3((0.625 - 0.5) * 0.0673, 0.0085, (0.95 - 0.5) * 0.1428));
    const down = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    let local = rig.worldToLocal(want.clone().add(new THREE.Vector3(0, 0.4, 0)));
    hand('right').quaternion.copy(down);
    for (let k = 0; k < 3; k++) {   // correct for the emulator's pose offset: aim so the ray really lands on the tab
      hand('right').position.copy(local); await wait(150);
      const g = gripOf('right'); g.updateMatrixWorld(true);
      const o = g.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(0, 0, -1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
      const at = o.addScaledVector(d, (want.y - o.y) / d.y), err = want.clone().sub(at).setY(0);
      if (err.length() < 0.002) break;
      local.add(err.applyQuaternion(rig.getWorldQuaternion(new THREE.Quaternion()).invert()));
    }
    await press('right', 'trigger'); await wait(200);
    return log('Point at the phone and pull the trigger to click', player.tab === 2, { tab: player.tab });
  },
  async pickMeal(id = 'dal') {
    // open the Menu tab, then tap the meal's card; card i spans y = 150 + i*162 .. +150 of 822 design points
    const { THREE, phone, player } = D(), i = ['tawook', 'dal', 'pasta'].indexOf(id);
    const at = (u, v) => phone.localToWorld(new THREE.Vector3((u - 0.5) * 0.0673, 0.0085, (v - 0.5) * 0.1428)).toArray();
    const tap = async (u, v) => { const p = at(u, v); await tipAt('right', p); await wait(250); await tipAt('right', [p[0], p[1] + 0.15, p[2]]); await wait(450); };
    await tap(0.125, 0.95);                               // Menu tab (first of 4)
    await tap(0.5, (150 + i * 162 + 75) / 822);           // the card
    return log(`Pick ${id} on the phone's menu`, player.meal.meal === id, { tab: player.tab, meal: player.meal.meal });
  },
  async returnBowl() {
    // finish the meal first (the bin only takes a bowl you have eaten from), then carry it to the bin by Door 1
    const d = D(), n = await import('./src/sim/nutrition.js');
    let m = d.player.meal, t = 8;
    for (const it of n.MEALS[m.meal].items) for (let i = 0; i < it.bites; i++) m = n.bite(m, it.id, (t += 0.1));
    d.player.meal = m;
    const { THREE, bowl } = d;
    await tipAt('left', bowl.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.04, 0)).toArray()); await wait(200);
    hand('left').updateButtonValue('squeeze', 1); await wait(300);
    for (let i = 0; i < 6 && head().distanceTo(new THREE.Vector3(BINS[0][0], 1.6, BINS[0][2])) > 1.2; i++) {
      const h = head(), dx = BINS[0][0] + 0.8 - h.x, dz = BINS[0][2] - 0.8 - h.z, dist = Math.hypot(dx, dz), step = Math.min(dist, 4.5);
      await teleportTo(h.x + (dx / dist) * step, h.z + (dz / dist) * step);
    }
    await tipAt('left', [BINS[0][0], 1.0, BINS[0][2]]); await wait(300);
    hand('left').updateButtonValue('squeeze', 0); await wait(400);
    return log('Carry the finished bowl to the return bin', d.player.returned && !bowl.visible, { returned: d.player.returned, bowlVisible: bowl.visible });
  },
  async wristPanel() {
    const r = D().renderer.xr; let found = null;
    for (const i of [0, 1]) r.getController(i).traverse(o => { if (o.isMesh && o.material?.map?.image?.width === 512 && o.material.map.image.height === 256) found = o; });
    return log('Wrist panel is on a controller', !!found, {});
  },
  async all() {
    report.length = 0;
    X().controlMode = 'programmatic';   // the control panel (manual mode) would otherwise reset the controllers every frame
    for (const s of ['start', 'walkToSanitiser', 'sanitise', 'sit', 'pickMeal', 'eat', 'grabBowl', 'tapPhone', 'laserPhone', 'wristPanel', 'returnBowl']) {
      try { await this[s](); } catch (e) { log(s, false, { error: String(e) }); }
    }
    X().controlMode = 'manual';        // hand the controllers back to the panel
    return report;
  },
};
window.vrtest = vrtest;
