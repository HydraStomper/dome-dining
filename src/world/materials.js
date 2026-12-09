// Material fixes after loading the GLBs: stone joints drawn from world position (no baking, crisp
// at any distance), translucent frit glass, glowing lamps.
import * as THREE from 'three';

const STONE = {
  PortlandStone:     { wall: true, r: 30, bw: 1.2, rh: 0.6 },
  PortlandStoneCore: { wall: true, r: 7,  bw: 1.2, rh: 0.6 },
  FloorStone:        { wall: false,      bw: 1.6, rh: 0.8 },
};
const f = x => x.toFixed(3);

function addJoints(m, s) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const uv = s.wall ? `vec2(atan(vWPos.z, vWPos.x) * ${f(s.r)}, vWPos.y)` : 'vWPos.xz';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nfloat stHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 uv = ${uv};
        float row = floor(uv.y / ${f(s.rh)});
        float uu = uv.x / ${f(s.bw)} + 0.5 * mod(row, 2.0);
        vec2 q = vec2(fract(uu) * ${f(s.bw)}, fract(uv.y / ${f(s.rh)}) * ${f(s.rh)});
        vec2 d = min(q, vec2(${f(s.bw)}, ${f(s.rh)}) - q);
        float m = min(d.x, d.y), w = fwidth(m) + 1e-4;
        float joint = 1.0 - smoothstep(0.006 - w, 0.006 + w, m);
        float tone = 0.94 + 0.10 * stHash(vec2(floor(uu), row));
        diffuseColor.rgb *= mix(tone, 0.72, joint);
      }`);
  };
  m.customProgramCacheKey = () => 'stone-' + m.name;
}

// Base colours (linear, from blender/dome.blend) for materials whose Blender colour came from a
// procedural node the glTF export can't carry.
const BASE = {
  PortlandStone: [0.80, 0.65, 0.44], PortlandStoneCore: [0.80, 0.65, 0.44], FloorStone: [0.72, 0.62, 0.48],
  ChickenGrill: [0.62, 0.36, 0.14], Cucumber: [0.58, 0.74, 0.38], Rice: [0.86, 0.66, 0.38],
  // compostable packaging: sugarcane-fibre bowls, kraft-card carrier boxes (nothing comes back to be washed)
  BowlPP: [0.80, 0.70, 0.52], BoxShell: [0.58, 0.42, 0.25], BoxLiner: [0.72, 0.60, 0.42],
};
const FIBRE = new Set(['BowlPP', 'BoxShell', 'BoxLiner']);

export function tuneMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (m.userData.tuned) continue;
      m.userData.tuned = true;
      if (BASE[m.name]) m.color.setRGB(...BASE[m.name]);
      if (FIBRE.has(m.name)) m.roughness = 0.9;   // matte fibre, not shiny plastic
      if (STONE[m.name]) addJoints(m, STONE[m.name]);
      if (m.name === 'FritGlass') Object.assign(m, { transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
      if (m.name === 'LidPET') Object.assign(m, { transparent: true, opacity: 0.25, depthWrite: false });
    }
  });
}
