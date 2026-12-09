// Dome Dining VR: loads the Blender models and plays one group of 170 (the other three groups repeat it).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { groupAt, PHASES, BLOCK, SHOW_END } from './sim/timeline.js';
import { seats, tables, toWorld, seatLocal, droneTrips, staffJobs, DOORS } from './sim/schedule.js';
import { newMeal, bite } from './sim/nutrition.js';
import { makePlayerBowl } from './world/player-bowl.js';
import { makePhoneScreen, TABS } from './ui/phone-screen.js';
import { phoneView, scoopItem, nextSpeed, nextTodo } from './xr/rules.js';
import { sound } from './world/sound.js';
import { makeEffects } from './world/effects.js';
import { makePiece } from './xr/hands.js';
import { renderEnd } from './ui/story.js';
import { makeVR } from './xr/vr.js';
import { tuneMaterials } from './world/materials.js';
import { makeCrowd } from './world/crowd.js';
import { makeDelivery } from './world/delivery.js';
import { makeStaff } from './world/staff.js';
import { makeDesktop, SHOTS, clockOf, CAPTIONS } from './ui/desktop.js';

const status = document.getElementById('status');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.xr.enabled = true;
renderer.xr.setFoveation(1);
document.body.appendChild(renderer.domElement);
const vrButton = VRButton.createButton(renderer);
document.body.appendChild(vrButton);
// On a computer with no headset the button only says "VR NOT SUPPORTED" and covers the timeline.
navigator.xr?.isSessionSupported('immersive-vr').then(ok => { vrButton.hidden = !ok; }) ?? (vrButton.hidden = true);

const scene = new THREE.Scene();
scene.background = new THREE.Color().setRGB(0.62, 0.70, 0.82);
scene.add(new THREE.HemisphereLight(0xdfe7f2, 0x7a6a54, 1.0));
// metals (ring cladding, lift, phone frame) reflect their surroundings; with nothing to reflect they render black
const sky = new THREE.Scene(); sky.background = scene.background;
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(sky).texture; scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight(0xffe6c8, 2.6);
sun.position.set(-30, 60, 20);
// Desktop only: the roof lattice throws its triangle pattern across the floor, like the Great Court.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;   // PCFSoft was removed in three r18x
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
scene.add(sun);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 300);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);

const NAMES = ['dome', 'student_seated_mid', 'student_seated_far', 'student_walk', 'hair', 'staff', 'bowl', 'bowl_dal', 'bowl_pasta',
  'bowl_player', 'bowl_player_dal', 'bowl_player_pasta', 'drone', 'box', 'phone'];
const loader = new GLTFLoader();
let loaded = 0;
const assets = Object.fromEntries(await Promise.all(NAMES.map(n => loader.loadAsync(`./assets/${n}.glb`).then(g => {
  status.textContent = `Loading ${++loaded} / ${NAMES.length}`;
  tuneMaterials(g.scene);
  return [n, g.scene];
}))));
status.textContent = '';
scene.add(assets.dome);
assets.dome.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.material.name !== 'FritGlass'; } });

// The player's place at A7: a bowl that empties as you eat, and the phone with a live screen.
const A = tables().find(t => t.letter === 'A'), a7 = seats().find(s => s.code === 'A7');
const player = { meal: newMeal(), sanitised: false, seated: false, tab: 0, choose: id => chooseMeal(id) };
// one detailed bowl per meal; only the chosen one is shown (playerBowl is what you grab and eat from)
const myBowls = { tawook: makePlayerBowl(assets.bowl_player, 'tawook'), dal: makePlayerBowl(assets.bowl_player_dal, 'dal'), pasta: makePlayerBowl(assets.bowl_player_pasta, 'pasta') };
const playerBowl = new THREE.Group();
for (const [id, b] of Object.entries(myBowls)) { b.bowl.userData.meal = id; playerBowl.add(b.bowl); }
const chooseMeal = id => {   // from the phone's Menu; locked once you have taken a bite
  if (player.meal.first != null || !myBowls[id]) return;
  player.meal = newMeal(id);
  for (const b of playerBowl.children) b.visible = b.userData.meal === id;
};
playerBowl.position.fromArray(toWorld(A, [seatLocal(7)[0], 0.33], 0.766)); playerBowl.rotation.y = a7.yaw;
const phone = assets.phone;
phone.position.fromArray(toWorld(A, [seatLocal(7)[0] + 0.17, 0.40], 0.766)); phone.rotation.y = a7.yaw + Math.PI + 0.15;   // top of the phone away from you, as in Blender
scene.add(playerBowl, phone);
chooseMeal('tawook');
// R (replay): a fresh bowl of the same meal, back on the table, checklist cleared
const bowlHome = playerBowl.position.clone(), phoneHome = phone.position.clone();
addEventListener('keydown', e => {
  if (e.key !== 'r' && e.key !== 'R') return;
  Object.assign(player, { meal: newMeal(player.meal.meal), sanitised: false, seated: false, returned: false, tab: 0 });
  playerBowl.visible = true; playerBowl.position.copy(bowlHome); playerBowl.rotation.set(0, a7.yaw, 0);
  phone.position.copy(phoneHome); phone.rotation.set(0, a7.yaw + Math.PI + 0.15, 0);
  myBowls[player.meal.meal].show(player.meal);
});
const screen = makePhoneScreen();
phone.traverse(o => { if (o.isMesh && o.material.name === 'PhoneScreen') {
  o.material = new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false });   // a lit screen, not a surface
} });

const crowd = makeCrowd(assets, scene);
const delivery = makeDelivery(assets, scene, crowd.people);
const staff = makeStaff(assets, scene);

// Seat shot: seated eye height, looking across the table toward the core.
const eye = toWorld(A, [seatLocal(7)[0], 0.95], 1.2), across = toWorld(A, [seatLocal(7)[0] - 0.3, -6], 0.0);   // tilted ~12° down so the bowl shows
SHOTS[1].pos = eye; SHOTS[1].look = across;
SHOTS[5].pos = toWorld(A, [seatLocal(7)[0] + 0.05, 0.85], 1.15); SHOTS[5].look = toWorld(A, [seatLocal(7)[0] + 0.07, 0.30], 0.76);
camera.position.fromArray(eye); camera.lookAt(new THREE.Vector3().fromArray(across));
const hud = document.getElementById('hud');
const desk = makeDesktop(camera, renderer.domElement, hud);
desk.state.base = camera.quaternion.clone();

// VR: start outside Door 1 as delivery begins, so you watch the drones land before doors open; then sanitise, sit at A7, eat.
const effects = makeEffects(scene);
const vr = makeVR({ renderer, scene, rig, camera, player, bowl: playerBowl, phone, screen, seat: a7, door: DOORS[0], effects,
  onNextPhase: () => { desk.state.jump = (desk.state.jump || 0) + 1; }, onSpeed: () => { desk.state.speed = nextSpeed(desk.state.speed); } });
// audio may only start after a user gesture
addEventListener('keydown', () => sound.start(), { once: true });
renderer.domElement.addEventListener('pointerdown', () => sound.start(), { once: true });
window.__dome = { THREE, player, rig, camera, renderer, scene, bowl: playerBowl, phone, seat: a7, desk };   // read by xr-test.js (dev only)
renderer.xr.addEventListener('sessionstart', () => {
  sun.castShadow = false;   // Quest budget: no real-time shadows in the headset
  camera.position.set(0, 0, 0); camera.quaternion.identity();
  Object.assign(desk.state, { t: 0, speed: 1, playing: true });
  document.getElementById('intro').hidden = true;
  vr.start();
});

// Quest page (vr.html): no presenter screens or HUD; one big button starts the headset session.
if (document.body.dataset.mode === 'vr') {
  desk.state.hud = false;
  const enter = document.getElementById('enter');
  const ready = () => { enter.disabled = false; enter.textContent = 'Enter VR'; status.textContent = 'Ready'; };
  if (!navigator.xr) { enter.textContent = 'Open this page in the Quest Browser'; }
  else navigator.xr.isSessionSupported('immersive-vr').then(ok => ok ? ready() : (enter.textContent = 'This browser has no VR'));
  enter.onclick = async () => {
    enter.disabled = true; enter.textContent = 'Starting…';
    try {
      renderer.xr.setSession(await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'layers'] }));
    } catch (err) { status.textContent = `Could not start VR: ${err.message}`; }
  };
  renderer.xr.addEventListener('sessionend', ready);
}

// Desktop: click the food in your bowl to take a bite, click a phone tab to switch screens.
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => (down = [e.clientX, e.clientY]));
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;   // a drag, not a click
  ray.setFromCamera(ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const hit = ray.intersectObjects([playerBowl, phone], true)[0];
  if (!hit) return;
  if (hit.object.material.map === screen.texture) { const h = screen.hitAt(hit.uv.x, hit.uv.y, TABS[player.tab]); if (h?.tab != null) player.tab = h.tab; if (h?.meal) chooseMeal(h.meal); return; }
  const l = playerBowl.worldToLocal(hit.point.clone()), item = scoopItem(l.x, l.z, player.meal);
  if (!item) return;
  // the piece lifts out of the bowl and glides toward the camera, shrinking, as if eaten
  const piece = makePiece(item); scene.add(piece); piece.position.copy(hit.point);
  effects.fly(piece, () => camera.localToWorld(new THREE.Vector3(0, -0.12, -0.25)), 0.35, 0.2, p => p.parent?.remove(p));
  player.meal = bite(player.meal, item, desk.state.t); sound.crunch();
});

const nextPhaseTime = t => { const b = Math.floor(Math.max(0, t) / BLOCK), l = t - b * BLOCK; const n = PHASES.find(([, s]) => s > l + 1e-6); return n ? b * BLOCK + n[1] : (b + 1) * BLOCK; };

const TRIPS = droneTrips(), JOBS = staffJobs();
let last = performance.now(), fps = 72, frames = 0, acc = 0, lastMeal = player.meal, endShown = false;
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const st = desk.state;
  for (; st.jump > 0; st.jump--) st.t = nextPhaseTime(st.t);
  if (st.playing) st.t = Math.min(SHOW_END, st.t + (dt * st.speed) / 60);
  const ph = groupAt(st.t);
  const local = st.t < 0 ? st.t : ph.local;
  const inside = crowd.update(local, ph.phase === 'done', now / 1000);
  const flying = delivery.update(local, ph.phase === 'done');
  desk.state.follow = delivery.track(1, local, ph.phase === 'done');
  const ear = camera.getWorldPosition(new THREE.Vector3());
  sound.update(inside, Math.min(Infinity, ...flying.map(p => Math.hypot(p[0] - ear.x, p[1] - ear.y, p[2] - ear.z))));
  staff.update(local, ph.block, ph.phase === 'done');
  effects.update(dt);
  if (renderer.xr.isPresenting) vr.update(dt, st.t, { clock: clockOf(st.t).slice(0, 5), speed: st.speed, phase: `${CAPTIONS[ph.phase][0]} · Block ${ph.block + 1}`, todo: nextTodo(player) });
  else desk.frame(dt, ph.phase);
  if (ph.phase === 'done' && !endShown && !renderer.xr.isPresenting) { endShown = true; renderEnd(document.getElementById('intro')); }
  if (ph.phase !== 'done') endShown = false;
  if (player.meal !== lastMeal) {               // the bowl empties; the phone flips to the timer on the first bite
    if (!lastMeal.first && player.meal.first != null) player.tab = TABS.indexOf('eating');
    myBowls[player.meal.meal].show(player.meal); lastMeal = player.meal;
  }
  screen.update(phoneView(st.t, player.meal, player), TABS[player.tab]);
  renderer.render(scene, camera);
  frames++; acc += dt; if (acc > 0.5) { fps = Math.round(frames / acc); frames = 0; acc = 0; }
  const info = renderer.info.render;
  const over = ph.phase === 'done', l = st.t < 0 ? -1 : local;
  const fed = over || ph.block > 0 || l >= 14.25 ? 170 : 0;
  const stats = [[fed, ' of 170 fed'], [over ? 18 : TRIPS.filter(x => x.land <= l).length + '/18', ' boxes landed'],
    [over ? 18 : JOBS.filter(j => j.end <= l).length + '/18', ' tables wiped'], [ph.phase === 'eat' ? 170 : 0, ' eating now']];
  desk.show(clockOf(st.t), ph, stats,
    `${fps} fps · ${info.calls} draw calls · ${(info.triangles / 1000).toFixed(0)}k triangles`);
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
