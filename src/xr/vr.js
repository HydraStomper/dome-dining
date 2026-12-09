// VR player on Quest 2: teleport + 30° snap turn (with a short fade), sit at A7, sanitise at the door,
// grab the bowl or phone (grip), scoop food (trigger in the bowl) and eat it at the mouth, tap phone tabs.
// All decisions come from rules.js (unit-tested); this file only reads controllers and moves things.
import * as THREE from 'three';
import { scoopItem, inBowl, atMouth, canStand, atSanitiser, atBin, BINS, SANITISERS, mealSummary } from './rules.js';
import { makeHand, makeFork, makePiece, TIP } from './hands.js';
import { bite } from '../sim/nutrition.js';
import { sound } from '../world/sound.js';
import { makeWrist, makeSign, makePanel } from './hud.js';

const v3 = () => new THREE.Vector3();

export function makeVR({ renderer, scene, rig, camera, player, bowl, phone, screen, seat, door, effects, onTeleportSeat, onNextPhase, onSpeed }) {
  // laser for clicking the phone from a distance (point + trigger), shown only while aimed at its screen
  const caster = new THREE.Raycaster(); caster.far = 1.5;
  const laserGeo = new THREE.BufferGeometry().setFromPoints([v3(), v3().set(0, 0, -1)]);
  const laserMat = new THREE.LineBasicMaterial({ color: 0x9CC3E6 });
  let wrist = null;   // the wrist panel goes on whichever controller reports itself as the left hand
  const hands = [0, 1].map(i => {
    const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i);
    rig.add(ray, grip);
    const h = { ray, grip, source: null, held: null, morsel: null, prev: {}, chewUntil: 0 };
    ray.addEventListener('connected', e => {
      h.source = e.data;
      if (!h.hand) {   // hands instead of controller models; the right hand also holds a fork
        // attached to the pointing pose: WebXR defines its -Z as where you point, so the hand always faces forward
        h.hand = makeHand(e.data.handedness); ray.add(h.hand.hand);
        h.laser = new THREE.Line(laserGeo, laserMat); h.laser.visible = false; ray.add(h.laser);
        if (e.data.handedness === 'right') { h.fork = makeFork(); h.fork.visible = false; ray.add(h.fork); }
      }
      if (e.data.handedness === 'left' && !wrist) wrist = makeWrist(ray);
    });
    ray.addEventListener('disconnected', () => (h.source = null));
    return h;
  });

  // teleport arc, target ring, A7 seat marker, fade sphere
  const arcGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0x9CC3E6 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.28, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9CC3E6 }));
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xE9A23B, transparent: true, opacity: 0.85 }));
  marker.position.set(seat.pos[0], 0.02, seat.pos[2]);
  const fade = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 8), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false }));
  fade.renderOrder = 999; camera.add(fade);
  arc.visible = ring.visible = marker.visible = false;
  scene.add(arc, ring, marker);
  // guidance signs, each shown only while it matters
  const signs = {
    sanitise: makeSign('Sanitise your hands', [SANITISERS[0][0], 1.75, SANITISERS[0][2]], '#3FA36B'),
    seat: makeSign('Your seat · A7', [seat.pos[0], 1.55, seat.pos[2]]),
    bin: makeSign('Compost your bowl here', [BINS[0][0], 1.6, BINS[0][2]], '#3FA36B'),
  };
  for (const s of Object.values(signs)) { s.visible = false; scene.add(s); }
  const welcome = makePanel(); welcome.visible = false; scene.add(welcome);   // what to do, shown on arrival until you sanitise
  let started = false;
  let fadeT = 0, pending = null, aiming = false, turnReady = true, lastTap = 0;

  const buzz = (h, strength, ms) => h.source?.gamepad?.hapticActuators?.[0]?.pulse?.(strength, ms);

  const head = v3(), tmp = v3(), q = new THREE.Quaternion();
  const world = o => o.getWorldPosition(v3());
  const tipOf = h => h.ray.localToWorld(TIP.clone());   // the index fingertip, or the fork's tines when holding it
  const aimAtScreen = h => {   // where this controller's pointing ray meets the phone screen, or null
    caster.ray.origin.copy(world(h.ray)); caster.ray.direction.set(0, 0, -1).applyQuaternion(h.ray.getWorldQuaternion(q));
    const hit = caster.intersectObject(phone, true)[0];
    return hit?.object.material.map === screen.texture ? hit : null;
  };
  const tapScreen = (h, u, v) => {
    if (performance.now() - lastTap < 400) return;
    const hit = screen.hitAt(u, v, screen.tabs[player.tab]);
    if (hit) { if (hit.tab != null) player.tab = hit.tab; if (hit.meal) player.choose(hit.meal); lastTap = performance.now(); buzz(h, 0.25, 30); }
  };
  const mouth = () => camera.localToWorld(v3().set(0, -0.075, -0.04));   // just below and in front of the eyes

  function moveHeadTo(x, z, yaw) {   // put the user's head over (x, z), optionally facing yaw
    if (yaw != null) rig.rotation.y = yaw;
    rig.updateMatrixWorld(true);
    camera.getWorldPosition(head);
    rig.position.x += x - head.x; rig.position.z += z - head.z;
  }

  return {
    start() {
      sound.start(); started = true;
      // begin outside Door 1, facing the dome
      rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
      moveHeadTo(door.pos[0], door.pos[2] + 2.2, 0);
      marker.visible = true;
      camera.getWorldPosition(head);
      welcome.position.set(head.x - 0.9, 1.45, head.z - 1.6); welcome.lookAt(head.x, 1.45, head.z); welcome.visible = true;
    },
    update(dt, t, hud) {
      camera.getWorldPosition(head);
      if (wrist && hud) wrist.update(hud);
      if (started) {
        signs.sanitise.visible = !player.sanitised;
        if (player.sanitised) welcome.visible = false;
        signs.seat.visible = !player.seated;
        signs.bin.visible = player.meal.first != null && !player.returned;
      }
      for (const h of hands) {
        const gp = h.source?.gamepad; if (!gp) continue;
        const btn = i => !!gp.buttons[i]?.pressed, edge = i => btn(i) && !h.prev[i];
        const tip = tipOf(h), gripPos = world(h.grip);

        if (!player.sanitised && atSanitiser(gripPos.toArray())) {
          player.sanitised = true; buzz(h, 0.5, 120); sound.hiss();
          const s = SANITISERS.reduce((a, b) => (Math.hypot(b[0] - gripPos.x, b[2] - gripPos.z) < Math.hypot(a[0] - gripPos.x, a[2] - gripPos.z) ? b : a));
          effects?.gel(v3().set(s[0], 1.03, s[2]), () => world(h.grip));
        }
        // hand pose: fingers follow trigger and grip; holding the fork or an object closes the hand around it
        const forkOn = !!h.fork && player.seated && !h.held && bowl.visible && !mealSummary(player.meal).done;
        if (h.fork) h.fork.visible = forkOn;
        const trig = gp.buttons[0]?.value ?? 0, grp = gp.buttons[1]?.value ?? 0;
        h.hand?.pose(forkOn ? 0.5 : h.held ? 0.7 : trig, forkOn ? 0.85 : h.held ? 1 : grp, dt);
        // A / X: next phase, B / Y: speed (1x, 10x, 30x)
        if (edge(4)) onNextPhase?.();
        if (edge(5)) onSpeed?.();

        // grip: pick up / put down the bowl or the phone
        if (edge(1) && !h.held) {
          const near = [[bowl, 0.16], [phone, 0.13]].find(([o, r]) => o.visible && world(o).distanceTo(tip) < r && !hands.some(x => x.held === o));
          if (near) { h.held = near[0]; h.ray.attach(h.held); if (h.held === phone) phone.scale.setScalar(1.5); buzz(h, 0.3, 40); }   // held phone shown 1.5x so its text is readable on Quest 2
        }
        if (!btn(1) && h.held) {
          const o = h.held; scene.attach(o); h.held = null; if (o === phone) o.scale.setScalar(1);
          const p = world(o), onTable = !canStand(p.x, p.z) && p.y < 1.3;
          if (o === bowl && player.meal.first != null && atBin(p.toArray())) {   // lid on, bowl in the compost bin
            bowl.visible = false; player.returned = true; buzz(h, 0.6, 150); sound.done(); h.prev = { 0: btn(0), 1: btn(1), 4: btn(4), 5: btn(5) }; continue;
          }
          o.position.y = onTable ? 0.766 : 0;
          o.rotation.set(0, new THREE.Euler().setFromQuaternion(o.quaternion, 'YXZ').y, 0);
        }

        // point at the phone screen and pull the trigger: click (not while the fingertip is in the bowl)
        const aim = !h.held && phone.visible && !inBowl(tip.toArray(), world(bowl).toArray()) ? aimAtScreen(h) : null;
        if (h.laser) { h.laser.visible = !!aim && aim.distance > 0.1; if (aim) h.laser.scale.z = aim.distance; }
        if (aim && edge(0)) tapScreen(h, aim.uv.x, aim.uv.y);

        // trigger in the bowl: a piece lifts from the food onto the fork (0.15 s)
        if (edge(0) && !h.morsel && !h.held && performance.now() > h.chewUntil && inBowl(tip.toArray(), world(bowl).toArray())) {
          const local = bowl.worldToLocal(tip.clone()), item = scoopItem(local.x, local.z, player.meal);
          if (item) {
            const piece = makePiece(item); piece.userData.item = item;
            const surface = bowl.localToWorld(v3().set(local.x, 0.055, local.z));
            scene.add(piece); piece.position.copy(surface);
            const onFork = () => h.ray.localToWorld(TIP.clone().add(v3().set(0, 0.008, 0.004)));
            h.morsel = piece; h.morselReady = false;
            effects ? effects.fly(piece, onFork, 0.15, 1, p => { h.ray.attach(p); p.position.copy(TIP).add(v3().set(0, 0.008, 0.004)); h.morselReady = true; })
                    : (h.ray.attach(piece), (h.morselReady = true));
            buzz(h, 0.2, 30);
          }
        }
        // the piece reaches the mouth: it glides in and shrinks (0.18 s), then a short chewing pause
        if (h.morsel && h.morselReady && atMouth(tip.toArray(), head.toArray())) {
          const piece = h.morsel; h.morsel = null;
          player.meal = bite(player.meal, piece.userData.item, t);
          buzz(h, 0.7, 70); sound.crunch(); h.chewUntil = performance.now() + 450;
          effects ? effects.fly(piece, mouth, 0.18, 0.05, p => p.parent?.remove(p)) : h.ray.remove(piece);
        }

        // tap a phone tab with the other hand's tip (the phone's screen faces local +Y)
        if (!h.held) {
          const l = phone.worldToLocal(tip.clone());
          if (Math.abs(l.y - 0.0082) < 0.02 && Math.abs(l.x) < 0.034 && Math.abs(l.z) < 0.072) tapScreen(h, l.x / 0.0673 + 0.5, l.z / 0.1428 + 0.5);
        }

        // right stick: forward = aim teleport, left/right = snap turn 30°
        if (h.source.handedness === 'right') {
          const [ax, ay] = [gp.axes[2] ?? 0, gp.axes[3] ?? 0];
          if (ay < -0.7) aiming = true;
          if (aiming) {
            const o = world(h.ray), d = v3().set(0, 0, -1).applyQuaternion(h.ray.getWorldQuaternion(q));
            const pos = arcGeo.attributes.position, vel = d.multiplyScalar(7); let p = o.clone(), hit = null;
            for (let i = 0; i < 40; i++) {
              pos.setXYZ(i, p.x, p.y, p.z);
              if (!hit) { p.addScaledVector(vel, 0.03); vel.y -= 9.8 * 0.03; if (p.y <= 0) { hit = p.clone().setY(0.01); } }
            }
            pos.needsUpdate = true; arc.visible = true;
            const ok = hit && canStand(hit.x, hit.z);
            ring.visible = !!hit; if (hit) ring.position.copy(hit);
            ring.material.color.set(ok ? 0x9CC3E6 : 0xC0504D); arc.material.color.set(ok ? 0x9CC3E6 : 0xC0504D);
            if (ay > -0.3) {   // released: go there (or sit, if it is the A7 seat)
              aiming = arc.visible = ring.visible = false;
              if (ok) { pending = Math.hypot(hit.x - seat.pos[0], hit.z - seat.pos[2]) < 0.6 ? 'seat' : hit; fadeT = 0.0001; }
            }
          }
          if (Math.abs(ax) > 0.7 && turnReady) {
            turnReady = false; camera.getWorldPosition(head);
            rig.rotation.y -= Math.sign(ax) * Math.PI / 6; moveHeadTo(head.x, head.z);
          }
          if (Math.abs(ax) < 0.3) turnReady = true;
        }
        h.prev = { 0: btn(0), 1: btn(1), 4: btn(4), 5: btn(5) };
      }

      // fade out, move, fade in (0.15 s each way)
      if (fadeT > 0) {
        fadeT += dt;
        if (pending && fadeT >= 0.15) {
          if (pending === 'seat') { moveHeadTo(seat.pos[0], seat.pos[2], seat.yaw + Math.PI); player.seated = true; marker.visible = false; onTeleportSeat?.(); }
          else moveHeadTo(pending.x, pending.z);
          pending = null;
        }
        fade.material.opacity = fadeT < 0.15 ? fadeT / 0.15 : Math.max(0, 1 - (fadeT - 0.15) / 0.15);
        if (fadeT > 0.3) { fadeT = 0; fade.material.opacity = 0; }
      }
    },
  };
}
