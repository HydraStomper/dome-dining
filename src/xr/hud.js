// In-headset text (the desktop HUD is HTML, which a headset cannot show):
// a wrist panel on the left controller and floating signs that guide you through lunch.
import * as THREE from 'three';

const FONT = '-apple-system, system-ui, Roboto, sans-serif';
function canvasTex(w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { c, g: c.getContext('2d'), t };
}

// Wrist panel: clock, phase, the one thing to do next, speed. 14 x 7 cm, above the back of the left hand.
export function makeWrist(grip) {
  const { c, g, t } = canvasTex(512, 256);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.07), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  mesh.position.set(0, 0.045, 0.02); mesh.rotation.x = -Math.PI / 3;   // tilted toward the face when you look at your hand
  grip.add(mesh);
  let last = '';
  return {
    mesh,
    update(v) {
      const key = JSON.stringify(v); if (key === last) return; last = key;
      g.clearRect(0, 0, 512, 256);
      g.fillStyle = 'rgba(20,23,27,0.88)'; g.beginPath(); g.roundRect(0, 0, 512, 256, 36); g.fill();
      g.fillStyle = '#F2EDE4'; g.font = `700 64px ${FONT}`; g.fillText(v.clock, 30, 80);
      g.fillStyle = '#E9A23B'; g.font = `600 30px ${FONT}`; g.textAlign = 'right'; g.fillText(`${v.speed}×`, 482, 74); g.textAlign = 'left';
      g.fillStyle = '#AFC0CF'; g.font = `500 28px ${FONT}`; g.fillText(v.phase, 30, 124);
      g.fillStyle = '#F2EDE4';
      for (let px = 32; px >= 20; px -= 2) { g.font = `600 ${px}px ${FONT}`; if (g.measureText(v.todo).width <= 452) break; }   // shrink long lines to fit
      g.fillText(v.todo, 30, 178);
      g.fillStyle = '#8f8a80'; g.font = `400 22px ${FONT}`; g.fillText('A / X next phase · B / Y speed', 30, 226);
      t.needsUpdate = true;
    },
  };
}

// Welcome panel: what to do, in order, and the buttons. 1.2 x 0.75 m, shown once when you arrive.
export function makePanel() {
  const { g, t } = canvasTex(1024, 640);
  g.fillStyle = 'rgba(20,23,27,0.92)'; g.beginPath(); g.roundRect(0, 0, 1024, 640, 44); g.fill();
  g.fillStyle = '#F2EDE4'; g.font = `700 64px ${FONT}`; g.fillText('Dome Dining', 64, 112);
  g.fillStyle = '#AFC0CF'; g.font = `500 30px ${FONT}`; g.fillText('You are A7 · Block 1 of 4 · watch the drones land, doors open 12:03', 64, 160);
  [['Sanitise at Door 1', 'hand under the dispenser'], ['Sit at A7', 'right stick forward, aim at the orange ring'],
   ['Choose your meal', 'point at the phone, pull the trigger'], ['Eat', 'trigger in the bowl, fork to your mouth'],
   ['Compost your bowl', 'grip it and drop it in the bin by Door 1']].forEach(([a, b], i) => {
    const y = 236 + i * 64;
    g.fillStyle = '#E9A23B'; g.font = `700 32px ${FONT}`; g.fillText(String(i + 1), 64, y);
    g.fillStyle = '#F2EDE4'; g.font = `600 32px ${FONT}`; g.fillText(a, 112, y);
    g.fillStyle = '#8f8a80'; g.font = `400 26px ${FONT}`; g.fillText(b, 440, y);
  });
  g.fillStyle = '#8f8a80'; g.font = `400 26px ${FONT}`; g.fillText('A / X next phase · B / Y speed · wrist panel shows what is next', 64, 590);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  mesh.renderOrder = 10;
  return mesh;
}

// Floating sign: a rounded label with a dot, always turned to face you.
export function makeSign(text, pos, colour = '#E9A23B') {
  const { g, t } = canvasTex(512, 128);
  g.fillStyle = 'rgba(20,23,27,0.85)'; g.beginPath(); g.roundRect(4, 4, 504, 120, 60); g.fill();
  g.fillStyle = colour; g.beginPath(); g.arc(64, 64, 18, 0, 7); g.fill();
  g.fillStyle = '#F2EDE4'; g.font = `600 44px ${FONT}`; g.textBaseline = 'middle'; g.fillText(text, 100, 66);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false }));
  s.scale.set(1.2, 0.3, 1); s.position.set(...pos); s.renderOrder = 10;   // readable from the doorway, about 3 m away
  return s;
}
