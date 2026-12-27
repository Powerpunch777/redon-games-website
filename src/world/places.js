import * as THREE from "three";
import { GLSL_NOISE, boxes, clamp, glow, lerp, noise, random, smooth } from "./kit.js";

const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

/* ---------- The pasture: Stop Animals! ---------- */
export function pasture() {
  const group = new THREE.Group();
  const rnd = random(21);
  const list = [];
  const top = (x, z) => Math.round(noise(x * 0.16 + 9, 0, z * 0.16) * 2) * 0.5;
  const R = 11;
  const grass = ["#6cc04a", "#62b542", "#77ca52", "#58a93c"];
  const sand = ["#e3c07d", "#d8b26e", "#ebcb8c"];
  const soil = ["#8a5a34", "#7b4e2c", "#98683f"];
  const rock = ["#7d7f88", "#6d7079", "#8c8e97"];
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    const r = Math.hypot(x, z) + (noise(x * 0.4, 3, z * 0.4) - 0.5) * 2.4;
    if (r > R) continue;
    const ring = Math.abs(Math.hypot(x, z) - 7) < 1.9;
    const h = ring || Math.hypot(x, z) < 8 ? 0 : top(x, z);
    list.push([x, h - 0.5, z, 1, 1, 1, pick(rnd, ring ? sand : grass)]);
    // Rough underside, deeper toward the middle.
    const depth = Math.max(1, Math.round((1 - (r / R) ** 1.6) * 9 + rnd() * 2.4));
    for (let y = 1; y <= depth; y++) {
      if (r > R - 3.2 - y * 1.1 || y >= depth - 1) list.push([x, h - 0.5 - y, z, 1, 1, 1, pick(rnd, y < 3 ? soil : rock)]);
    }
  }
  const tree = (x, z, s) => {
    const y = top(x, z);
    list.push([x, y + 1.2 * s, z, 0.7 * s, 2.4 * s, 0.7 * s, "#7a4d2b"]);
    [[0, 3, 0, 3, 1.4, 3], [0.3, 4.1, 0.1, 2.2, 1.2, 2.3], [-0.9, 3.2, 0.8, 1.5, 1.2, 1.6], [0.1, 4.9, 0, 1.2, 0.8, 1.2]].forEach(([a, b, c, d, e, f], i) =>
      list.push([x + a * s, y + b * s, z + c * s, d * s, e * s, f * s, ["#3f9a4a", "#4fae55", "#378c43", "#5dbb60"][i]]));
  };
  [[-8, -4, 1], [-5, -9, 1.15], [1, -10, 0.9], [7, -7, 1.2], [9, -2, 0.8]].forEach((t) => tree(...t));
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const x = Math.cos(a) * 4.4, z = Math.sin(a) * 4.4;
    if (i % 2 === 0) list.push([x, 0.45, z, 0.22, 1, 0.22, "#a8713c"]);
  }
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.283, r = rnd() * 3.6;
    list.push([Math.cos(a) * r, 0.14, Math.sin(a) * r, 0.16, 0.3, 0.16, pick(rnd, ["#ff7ba8", "#fff3b0", "#ffffff", "#4fae55", "#4fae55"])]);
  }
  group.add(boxes(list));
  // Rails between the fence posts.
  const rail = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.07, 4, 20), new THREE.MeshStandardMaterial({ color: "#c08a4e" }));
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 0.72;
  rail.castShadow = true;
  const rail2 = rail.clone();
  rail2.position.y = 0.4;
  group.add(rail, rail2);

  const herd = [];
  return {
    group,
    // The bodies carry their glow (eyes, gems) in the vertex alpha channel.
    setAnimals(scene) {
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, flatShading: false });
      material.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>",
          "totalEmissiveRadiance += vColor.rgb * vColor.a * 1.1;").replace("#include <opaque_fragment>", "diffuseColor.a = 1.;\n#include <opaque_fragment>");
      };
      const order = [["Lion", 0.82, 0], ["Fox", 0.62, 0.9], ["Gorilla", 0.92, 1.0], ["Bunny", 0.56, -0.8], ["Giraffe", 0.78, 0.3], ["Corgi", 0.62, -0.9], ["Dragon", 0.82, 0], ["Panda", 0.7, 0.5]];
      order.forEach(([name, scale, lane], i) => {
        const source = scene.getObjectByName(name);
        const mesh = new THREE.Mesh(source.geometry, material);
        source.updateWorldMatrix(true, false);
        mesh.applyMatrix4(source.matrixWorld);
        mesh.castShadow = true;
        const body = new THREE.Group();
        body.add(mesh);
        body.scale.setScalar(scale);
        group.add(body);
        herd.push({ body, lane, phase: (i / order.length) * Math.PI * 2, pace: 7 + (i % 3) * 1.1, hop: 0.34 + (i % 2) * 0.12 });
      });
    },
    update(t) {
      for (const a of herd) {
        const angle = a.phase - t * 0.34;
        const r = 7 + a.lane;
        const step = t * a.pace + a.phase * 3;
        a.body.position.set(Math.cos(angle) * r, Math.abs(Math.sin(step)) * a.hop, Math.sin(angle) * r);
        a.body.rotation.set(Math.cos(step * 2) * 0.09, Math.PI - angle, Math.sin(step) * 0.05);
      }
    },
  };
}

/* ---------- The ground: a meadow with a hole in it, seen while falling ---------- */
export function land() {
  const group = new THREE.Group();
  const rnd = random(58);
  const grass = ["#5fae45", "#6cbb4e", "#55a13f", "#78c456"];
  const soil = ["#a9703a", "#98602f", "#b67d43"];
  const list = [];
  const size = 3;
  const hill = (x, z, r) => Math.round(noise(x * 0.05 + 3, 2, z * 0.05) * 7 * smooth(34, 62, r));
  for (let x = -96; x <= 96; x += size) for (let z = -96; z <= 60; z += size) {
    const r = Math.hypot(x, z) + (noise(x * 0.16, 7, z * 0.16) - 0.5) * 5;
    if (r < 27.5 || (z > 12 && r < 46)) continue; // open toward the camera, which falls in on that side
    const rim = r < 31.5, h = hill(x, z, r);
    list.push([x, h - 3, z, size, 6, size, pick(rnd, rim ? soil : grass)]);
    if (!rim && r > 36 && rnd() < 0.05) {
      const s = 1.5 + rnd() * 1.3;
      list.push([x, h + 1.2 * s, z, 0.7 * s, 2.4 * s, 0.7 * s, "#7a4d2b"], [x, h + 3.2 * s, z, 3 * s, 1.8 * s, 3 * s, "#3f9a4a"], [x + 0.2 * s, h + 4.6 * s, z, 1.9 * s, 1.2 * s, 1.9 * s, "#55b45a"]);
    }
  }
  group.add(boxes(list));
  return group;
}

/* ---------- The shaft: Dig to the Core ---------- */
const STRATA = [
  [0, "#b89a62"], [0.05, "#a9703a"], [0.12, "#8f4f26"], [0.18, "#a86a3c"], [0.24, "#6d4a3a"], [0.3, "#8f8a84"], [0.36, "#6b6f78"],
  [0.41, "#4d525e"], [0.46, "#7d5a4a"], [0.51, "#565a66"], [0.57, "#40404c"], [0.65, "#5e3a34"], [0.75, "#43292b"], [0.84, "#5e1f16"], [0.92, "#7c1d0d"], [1, "#a82408"],
];
const wallRadius = (cx, y, cz) => 30 - noise(cx * 1.6 + 4, Math.floor(y / 6) * 1.7, cz * 1.6) * 5.5 - noise(cx * 7, y * 0.32, cz * 7) * 2.6;
export function shaft(height, texture) {
  const group = new THREE.Group();
  const radial = 84, rows = 130;
  const positions = [], colors = [], index = [];
  const color = new THREE.Color();
  for (let j = 0; j <= rows; j++) {
    const v = j / rows, y = -v * height;
    for (let i = 0; i <= radial; i++) {
      const a = ((i % radial) / radial) * Math.PI * 2;
      const cx = Math.cos(a), cz = Math.sin(a);
      const r = wallRadius(cx, y, cz);
      positions.push(cx * r, y + (noise(cx * 5, y, cz * 5) - 0.5) * 1.4, cz * r);
      const s = clamp(v + (noise(cx * 2.4, y * 0.06, cz * 2.4) - 0.5) * 0.05, 0, 1);
      const layer = STRATA.findLast(([from]) => s >= from) ?? STRATA[0];
      color.set(layer[1]).multiplyScalar(0.8 + noise(cx * 12, y * 0.8, cz * 12) * 0.45);
      colors.push(color.r, color.g, color.b);
    }
  }
  const w = radial + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < radial; i++) {
    if (j < rows * 0.42 && Math.sin(((i + 0.5) / radial) * Math.PI * 2) > 0.55) continue; // the camera falls in through this side
    const a = j * w + i;
    index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const wall = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.BackSide }));
  wall.receiveShadow = true;
  group.add(wall);

  // Ore, in clusters on the walls.
  const rnd = random(77);
  const kinds = ["#ffb52e", "#22d3ee", "#8b5cff", "#2ee6a6", "#3aa0ff"];
  const count = 260;
  const ore = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.1, flatShading: true, emissive: "#ffffff", emissiveIntensity: 0.85 }), count);
  ore.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= vColor.rgb;");
  };
  const dummy = new THREE.Object3D();
  let n = 0;
  while (n < count) {
    const a = Math.PI * (1.02 + rnd() * 0.96), y = -8 - rnd() * (height - 14), kind = kinds[Math.floor(rnd() * kinds.length)];
    const cluster = 3 + Math.floor(rnd() * 5);
    const r = wallRadius(Math.cos(a), y, Math.sin(a)) - 0.3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    for (let k = 0; k < cluster && n < count; k++, n++) {
      dummy.position.set(x + (rnd() - 0.5) * 2, y + (rnd() - 0.5) * 1.8, z + (rnd() - 0.5) * 1);
      dummy.rotation.set(-Math.sin(a) * 0.9 + (rnd() - 0.5) * 1.1, 0, Math.cos(a) * 0.9 + (rnd() - 0.5) * 1.1);
      const s = 0.6 + rnd() * 1.5;
      dummy.scale.set(s, s * (1.9 + rnd() * 1.4), s);
      dummy.updateMatrix();
      ore.setMatrixAt(n, dummy.matrix);
      ore.setColorAt(n, color.set(kind));
    }
    if (rnd() < 0.8) {
      const light = glow(texture, kind, 11 + rnd() * 7, 0.34);
      light.position.set(x * 0.93, y, z * 0.93);
      group.add(light);
    }
  }
  group.add(ore);
  return group;
}

// The rock shelf the drill stands on.
export function shelf() {
  const geometry = new THREE.CylinderGeometry(10.5, 3, 9, 30, 6);
  const p = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z) || 1;
    const push = (noise(x * 0.5, y * 0.5, z * 0.5) - 0.5) * 3.2 * smooth(3, 10, r);
    p.setXYZ(i, x + (x / r) * push, y + (y > 4 ? (noise(x * 0.8, 1, z * 0.8) - 0.5) * 0.5 : (noise(x, y, z) - 0.5) * 1.6), z + (z / r) * push);
    color.set(y > 4 ? "#6f5a4e" : y > 0 ? "#5a4640" : "#3f3236").multiplyScalar(0.85 + noise(x * 2, y, z * 2) * 0.35);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  mesh.position.y = -4.5;
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}

/* ---------- Drifting specks: bubbles, dust, embers ---------- */
export function specks(count, box, color, size, rise) {
  const rnd = random(count + 13);
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    position.set([(rnd() - 0.5) * box[0], (rnd() - 0.5) * box[1], (rnd() - 0.5) * box[2]], i * 3);
    seed[i] = rnd();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const uniforms = { time: { value: 0 }, color: { value: new THREE.Color(color) }, size: { value: size }, ratio: { value: 1 } };
  const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float seed; uniform float time, size, ratio; varying float a;
      void main(){
        vec3 p = position; float h = ${box[1].toFixed(1)};
        p.y = mod(p.y + h * .5 + time * ${rise.toFixed(2)} * (.5 + seed), h) - h * .5;
        p.x += sin(time * .7 + seed * 30.) * .5;
        vec4 q = modelViewMatrix * vec4(p, 1.);
        a = (.35 + .65 * fract(seed * 7.)) * smoothstep(.5, .4, abs(p.y / h)) * smoothstep(1., 6., -q.z);
        gl_PointSize = size * ratio * (.4 + seed) * 10. / -q.z; gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: "uniform vec3 color; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(color, a * smoothstep(.5, .12, d)); }",
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/* ---------- The core: the studio ---------- */
export function core(texture) {
  const group = new THREE.Group();
  const uniforms = { time: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 32), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 p, n, v; void main(){ p = position / 9.; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); v = normalize(-q.xyz); gl_Position = projectionMatrix * q; }",
    fragmentShader: /* glsl */ `
      varying vec3 p, n, v; uniform float time; ${GLSL_NOISE}
      void main(){
        vec3 q = p * 3.1 + vec3(0., time * .03, 0.); vec3 w = vec3(fbm(q + 3.), fbm(q + 11.), fbm(q + 19.));
        float a = abs(fbm(q * 1.25 + w * 1.7 + time * .02) - .47);
        float crack = 1. - smoothstep(0., .085, a), warm = 1. - smoothstep(0., .26, a);
        vec3 c = mix(vec3(.045, .005, .004), vec3(.5, .026, .006), warm); c = mix(c, vec3(.95, .2, .03), crack * .9); c += vec3(1., .6, .22) * pow(crack, 5.) * .45;
        float rim = pow(1. - max(dot(n, v), 0.), 2.4); c += vec3(1., .12, .02) * rim * .95;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  group.add(ball);
  const halo = glow(texture, "#ff2a0c", 58, 0.62);
  halo.position.z = -6;
  group.add(halo);

  // The machinery around the core: three rings of steel segments.
  const rings = [];
  const rnd = random(12);
  const steel = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.75 });
  const lamp = new THREE.MeshBasicMaterial({ color: "#ff5a2a", fog: false });
  [[12.4, 44, 0.42, 0.12, 0.12], [14.6, 34, -0.5, 0.5, -0.08], [17, 60, 0.16, -0.22, 0.05]].forEach(([r, count, tiltX, tiltZ, speed]) => {
    const plates = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, count * 2);
    const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lamp, count);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    let gap = 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      gap = gap > 0 ? gap - 1 : rnd() < 0.09 ? 3 : 0;
      const arc = ((Math.PI * 2 * r) / count) * (gap ? 0 : 0.9);
      const tall = 0.55 + (i % 4 === 0 ? 0.6 : 0) + rnd() * 0.18;
      const put = (mesh, k, radius, sx, sy, sz, y = 0) => {
        o.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
        o.rotation.set(0, -a, 0);
        o.scale.set(sx, sy, sz).multiplyScalar(gap ? 0 : 1);
        o.updateMatrix();
        mesh.setMatrixAt(k, o.matrix);
      };
      put(plates, i * 2, r, 0.7, tall, arc);
      put(plates, i * 2 + 1, r + 0.42, 0.26, 0.26, arc * 1.12);
      plates.setColorAt(i * 2, c.set("#5a5257").multiplyScalar(0.75 + rnd() * 0.5));
      plates.setColorAt(i * 2 + 1, c.set("#2b2527"));
      put(lights, i, r + 0.38, 0.1, 0.12, i % 4 === 0 ? arc * 0.5 : 0.001, 0.38);
    }
    const ring = new THREE.Group();
    ring.add(plates, lights);
    const tilt = new THREE.Group();
    tilt.rotation.set(tiltX, 0, tiltZ);
    tilt.add(ring);
    group.add(tilt);
    rings.push([ring, speed]);
  });
  const heart = new THREE.PointLight("#ff4a1c", 1500, 70, 1.7);
  group.add(heart);
  return {
    group, uniforms,
    update(t) {
      uniforms.time.value = t;
      ball.rotation.y = t * 0.04;
      for (const [ring, speed] of rings) ring.rotation.y = t * speed;
      halo.material.opacity = lerp(0.55, 0.7, Math.sin(t * 0.9) * 0.5 + 0.5);
    },
  };
}
