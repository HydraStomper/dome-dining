// One InstancedMesh per glTF primitive. Each frame: begin(), add() only what is visible, end().
// Packing the visible ones first means hidden people cost no triangles at all.
import * as THREE from 'three';

export function instanced(scene, capacity, parent) {
  const meshes = [];
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld), o.material, capacity);
    im.frustumCulled = false; im.count = 0; im.castShadow = true;
    parent.add(im); meshes.push(im);
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let n = 0;
  return {
    begin() { n = 0; },
    // tints: { materialName: THREE.Color } for per-instance skin and hair
    add(pos, yaw = 0, scale = 1, tints) {
      m.compose(p.fromArray(pos), q.setFromEuler(e.set(0, yaw, 0)), s.setScalar(scale));
      for (const im of meshes) {
        im.setMatrixAt(n, m);
        const c = tints && tints[im.material.name];
        if (c) { im.material.color.set(0xffffff); im.setColorAt(n, c); }
      }
      n++;
    },
    end() {
      for (const im of meshes) { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    },
  };
}
