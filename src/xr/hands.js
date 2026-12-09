// VR hands (instead of controller models): skin-tone hands with a navy uniform cuff whose fingers
// curl with the buttons (trigger bends the index, grip closes the other three), a fork for the right
// hand, and food pieces shaped like what you scooped. Built from rounded shapes so fingers can bend.
import * as THREE from 'three';

// The app's interaction point in grip space (see vr.js tipOf). The straight index fingertip and the
// fork's tines are both placed exactly here, so pointing and scooping happen where you see them.
export const TIP = new THREE.Vector3(0, -0.02, -0.07);

const SKIN = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.62, 0.42, 0.30), roughness: 0.55 });
const CUFF = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.035, 0.05, 0.10), roughness: 0.8 });
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10).rotateX(Math.PI / 2).translate(0, 0, -len / 2);   // along -Z

// one finger: chained joints, each a group at the end of the previous bone, bending about X (down)
function finger(lengths, radius) {
  const root = new THREE.Group(), joints = [];
  let parent = root;
  lengths.forEach((len, i) => {
    const j = new THREE.Group(); parent.add(j); joints.push(j);
    j.add(new THREE.Mesh(capsule(radius * (1 - i * 0.08), len), SKIN));
    const next = new THREE.Group(); next.position.z = -len; j.add(next); parent = next;
  });
  return { root, joints, tip: parent };
}

export function makeHand(side) {
  const hand = new THREE.Group(), body = new THREE.Group(); hand.add(body);
  // palm (palm down, fingers toward -Z), thumb on the inside edge
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.03, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.42, 1.35), SKIN);
  palm.position.set(0, 0, 0.035); body.add(palm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.06, 16).rotateX(Math.PI / 2), CUFF);
  cuff.position.set(0, 0, 0.11); body.add(cuff);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.03, 12).rotateX(Math.PI / 2), SKIN);
  wrist.position.set(0, 0, 0.075); body.add(wrist);
  const F = {};
  [['index', -0.027, [0.042, 0.026, 0.02], 0.0085], ['middle', -0.009, [0.046, 0.029, 0.021], 0.0088],
   ['ring', 0.009, [0.043, 0.027, 0.02], 0.0083], ['pinky', 0.026, [0.034, 0.021, 0.017], 0.0074]].forEach(([n, x, lens, r]) => {
    const f = finger(lens, r); f.root.position.set(x, -0.002, -0.004); body.add(f.root); F[n] = f;
  });
  const thumb = finger([0.032, 0.026], 0.0095);
  thumb.root.position.set(-0.038, -0.006, 0.04); thumb.root.rotation.set(0.25, 0.75, -0.5); body.add(thumb.root); F.thumb = thumb;
  // place the hand so the straight index fingertip lands on TIP
  hand.updateMatrixWorld(true);
  const tip = F.index.tip.getWorldPosition(new THREE.Vector3());
  body.position.copy(TIP).sub(tip);
  if (side === 'left') hand.scale.x = -1;   // mirror for the left hand (three.js flips the faces for us)

  const curlOf = (f, k, w = [0.95, 1.15, 0.8]) => f.joints.forEach((j, i) => (j.rotation.x = -k * w[i]));
  let shown = { index: -1, rest: -1 };
  return {
    hand,
    // index 0..1 (trigger), rest 0..1 (grip); smoothed so fingers never snap
    pose(index, rest, dt = 1 / 72) {
      const a = 1 - Math.exp(-dt * 18);
      shown.index = shown.index < 0 ? index : shown.index + (index - shown.index) * a;
      shown.rest = shown.rest < 0 ? rest : shown.rest + (rest - shown.rest) * a;
      curlOf(F.index, shown.index);
      for (const n of ['middle', 'ring', 'pinky']) curlOf(F[n], shown.rest);
      F.thumb.joints.forEach((j, i) => (j.rotation.x = -shown.rest * (0.5 + i * 0.3)));
    },
  };
}

// A steel fork held in the right hand, tines ending on TIP.
export function makeFork() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xC9CDD2, metalness: 0.9, roughness: 0.25 });
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.003, 0.12), steel); handle.position.z = 0.03; g.add(handle);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.003, 0.03), steel); neck.position.z = -0.045; g.add(neck);
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0022, 0.032), steel);
    t.position.set(-0.0066 + i * 0.0044, 0.002, -0.075); t.rotation.x = 0.12; g.add(t);
  }
  g.position.copy(TIP).add(new THREE.Vector3(0, 0.004, 0.085));   // tine tips at TIP
  g.rotation.x = 0.15;
  return g;
}

// A bite-sized piece shaped like what it is.
const MAT = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
const SHAPE = {
  chunk: () => new THREE.BoxGeometry(0.018, 0.013, 0.016),
  ball: () => new THREE.SphereGeometry(0.007, 10, 8),
  dollop: () => new THREE.SphereGeometry(0.011, 10, 8).scale(1, 0.6, 1),
  grains: () => new THREE.SphereGeometry(0.012, 10, 8).scale(1, 0.5, 1),
  leaf: () => new THREE.CylinderGeometry(0.011, 0.011, 0.003, 12),
  tube: () => new THREE.CylinderGeometry(0.005, 0.005, 0.022, 8).rotateZ(Math.PI / 2),
};
const PIECE = {
  chicken: ['chunk', 0xB0682A], turkey: ['chunk', 0x613820], chickpeas: ['ball', 0xD2A35C], parmesan: ['leaf', 0xEDD9A0],
  rice: ['grains', 0xE3C99A], lentils: ['grains', 0xC76A16], yoghurt: ['dollop', 0xEDE8DC], sauce: ['dollop', 0x8C1A0A],
  salad: ['leaf', 0x6E9E46], greens: ['leaf', 0x2F5A1C], pasta: ['tube', 0xCC9E5C],
};
export function makePiece(item) {
  const [shape, colour] = PIECE[item] || ['ball', 0xCCCCCC];
  return new THREE.Mesh(SHAPE[shape](), MAT(colour));
}
