// Small animations: tweens (food onto the fork, bites into the mouth) and sanitiser gel.
import * as THREE from 'three';

const ease = t => 1 - Math.pow(1 - t, 3);   // ease-out: fast start, soft landing

export function makeEffects(scene) {
  const live = [];
  const gelMat = new THREE.MeshStandardMaterial({ color: 0xBFE3F2, roughness: 0.05, transparent: true, opacity: 0.75 });
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xF4FAFC, roughness: 0.6, transparent: true, opacity: 0.9 });
  const drop = new THREE.SphereGeometry(0.004, 8, 6), foam = new THREE.SphereGeometry(0.02, 12, 8);

  return {
    // Move obj (in world space) from its position to target() over dur seconds, shrinking to `scaleTo`.
    fly(obj, target, dur, scaleTo = 1, done) {
      scene.attach(obj);
      live.push({ t: 0, dur, from: obj.position.clone(), s0: obj.scale.x, target, scaleTo, obj, done });
    },
    // Gel drops from the nozzle onto the hand, then a little foam on the palm that fades as it dries.
    gel(nozzle, handAt) {
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(drop, gelMat); m.position.copy(nozzle).add(new THREE.Vector3((Math.random() - .5) * .006, 0, (Math.random() - .5) * .006));
        scene.add(m);
        live.push({ drop: m, v: new THREE.Vector3(0, -0.2 - i * 0.05, 0), delay: i * 0.05, handAt });
      }
      const f = new THREE.Mesh(foam, foamMat.clone()); f.scale.set(0.01, 0.01, 0.01); f.visible = false; scene.add(f);
      live.push({ foam: f, t: 0, handAt });
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const e = live[i];
        if (e.drop) {                         // a falling gel drop
          if ((e.delay -= dt) > 0) continue;
          e.v.y -= 9.8 * dt; e.drop.position.addScaledVector(e.v, dt);
          if (e.drop.position.y <= e.handAt().y + 0.01) { scene.remove(e.drop); live.splice(i, 1); }
        } else if (e.foam) {                  // foam: appears after the drops land, follows the hand, fades out
          e.t += dt; const h = e.handAt();
          e.foam.visible = e.t > 0.3; e.foam.position.set(h.x, h.y + 0.012, h.z);
          const k = Math.min(1, (e.t - 0.3) / 0.25); e.foam.scale.set(k * 1.2, k * 0.35, k);
          e.foam.material.opacity = 0.9 * Math.max(0, 1 - (e.t - 1.2) / 1.0);
          if (e.t > 2.3) { scene.remove(e.foam); live.splice(i, 1); }
        } else {                              // a tween
          e.t += dt; const k = Math.min(1, e.t / e.dur), u = ease(k);
          e.obj.position.lerpVectors(e.from, e.target(), u);
          e.obj.scale.setScalar(e.s0 + (e.scaleTo - e.s0) * u);
          if (k >= 1) { live.splice(i, 1); e.done?.(e.obj); }
        }
      }
    },
  };
}
