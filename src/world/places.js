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

/* ---------- The sea: Storm Passage ---------- */
const WAVES = [[1, 0.25, 0.115, 1.15, 0.95], [-0.45, 1, 0.19, 1.5, 0.5], [0.75, -0.7, 0.33, 2.0, 0.24], [0.2, 1, 0.62, 2.7, 0.1]].map(([x, z, k, s, a]) => {
  const l = Math.hypot(x, z);
  return [x / l, z / l, k, s, a];
});
export const seaHeight = (x, z, t) => WAVES.reduce((h, [dx, dz, k, s, a]) => {
  const w = Math.sin((dx * x + dz * z) * k + t * s) * 0.5 + 0.5;
  return h + (w * w * 2 - 0.75) * a;
}, 0);

export function sea() {
  const uniforms = {
    time: { value: 0 }, haze: { value: new THREE.Color() }, flash: { value: 0 }, ship: { value: new THREE.Vector4(0, 0, 0, 1) },
  };
  const geometry = new THREE.PlaneGeometry(260, 200, 260, 200).rotateX(-Math.PI / 2);
  const waves = WAVES.map(([x, z, k, s, a]) => `add(vec2(${x.toFixed(4)}, ${z.toFixed(4)}), ${k}, ${s.toFixed(3)}, ${a.toFixed(3)});`).join("");
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float time; varying vec3 world; varying vec3 nrm; varying float high;
      vec3 acc; vec2 slope; vec2 at;
      void add(vec2 d, float k, float s, float a){
        float p = dot(d, at) * k + time * s; float w = sin(p) * .5 + .5;
        acc.y += (w * w * 2. - .75) * a; slope += d * (2. * w * cos(p) * k * a);
      }
      void main(){
        vec4 q = modelMatrix * vec4(position, 1.); at = q.xz; acc = vec3(0.); slope = vec2(0.);
        ${waves}
        q.y += acc.y; high = acc.y; world = q.xyz; nrm = normalize(vec3(-slope.x, 1., -slope.y));
        gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, flash; uniform vec3 haze; uniform vec4 ship; varying vec3 world, nrm; varying float high;
      ${GLSL_NOISE}
      void main(){
        vec3 view = normalize(cameraPosition - world);
        float ripple = fbm(vec3(world.xz * .9, time * .5)) - .47;
        vec3 n = normalize(nrm + vec3(ripple * .55, 0., (fbm(vec3(world.zx * 1.1 + 9., time * .45)) - .47) * .55));
        bool under = view.y < 0. && !gl_FrontFacing;
        float f = pow(1. - max(dot(n, view), 0.), 4.);
        vec3 deep = vec3(.006, .045, .062), crest = vec3(.03, .22, .235), sky = haze * 1.15;
        vec3 c = mix(deep, crest, smoothstep(-.4, 1.9, high + ripple * .6));
        c = mix(c, sky, f * .72);
        float spec = pow(max(dot(reflect(-normalize(vec3(.35, .55, -.7)), n), view), 0.), 60.);
        c += spec * vec3(.6, .7, .72) * .55;
        float lace = fbm(vec3(world.xz * vec2(1.5, 1.1) + n.xz * 2., time * .22));
        float web = 1. - abs(fbm(vec3(world.xz * vec2(.8, .62) + n.xz * 1.5, 4. + time * .16)) - .47) * 7.;
        float foam = smoothstep(.5, 1.9, high + (lace - .45) * 1.6) * smoothstep(.1, .95, web) * .8 + smoothstep(1.45, 2.1, high + (lace - .5) * 2.) * .5;
        // Wash around the hull.
        vec2 d = world.xz - ship.xy; float cs = cos(ship.z), sn = sin(ship.z); d = mat2(cs, -sn, sn, cs) * d;
        float hull = length(d * vec2(1., .27)) ;
        foam += (1. - smoothstep(1.3, 2.7, hull + (lace - .5) * 2.6)) * .8 * ship.w;
        c = mix(c, vec3(.72, .82, .83), clamp(foam, 0., 1.) * .85);
        c += flash * vec3(.16, .2, .24) * (.4 + f);
        if(under) c = mix(vec3(.05, .3, .33), vec3(.3, .62, .62), smoothstep(.2, 1.8, high));
        float fog = 1. - exp(-pow(length(world - cameraPosition) * .0135, 2.));
        gl_FragColor = vec4(mix(c, haze, fog), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;

  // Rain in a box that travels with the camera.
  const count = 900;
  const points = new Float32Array(count * 6);
  const rnd = random(3);
  for (let i = 0; i < count; i++) {
    const x = (rnd() - 0.5) * 60, y = rnd() * 40, z = -rnd() * 50, l = 0.7 + rnd() * 0.9;
    points.set([x, y, z, x + l * 0.24, y + l, z], i * 6);
  }
  const rainGeometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(points, 3));
  // Both ends of a drop share one height, so they wrap round together.
  const drop = new Float32Array(count * 4).map((_, i) => (i % 2 ? points[Math.floor(i / 4) * 6 + 1] : Math.floor(i / 2) % 2));
  rainGeometry.setAttribute("drop", new THREE.BufferAttribute(drop, 2));
  const rainUniforms = { time: { value: 0 }, amount: { value: 0 }, base: { value: new THREE.Vector3() } };
  const rain = new THREE.LineSegments(rainGeometry, new THREE.ShaderMaterial({
    uniforms: rainUniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float time; uniform vec3 base; attribute vec2 drop; varying float a;
      void main(){
        float height = mod(drop.y - time * 34., 40.);
        vec3 p = position; p.y += height - drop.y; p.x += (height - 20.) * .24; a = drop.x;
        gl_Position = projectionMatrix * viewMatrix * vec4(p + base - vec3(0., 20., 0.), 1.);
      }`,
    fragmentShader: "uniform float amount; varying float a; void main(){ gl_FragColor = vec4(.8, .9, .95, amount * (.05 + .22 * a)); }",
  }));
  rain.frustumCulled = false;
  return { mesh, uniforms, rain, rainUniforms };
}

export function lightning() {
  const material = new THREE.MeshBasicMaterial({ color: "#eef6ff", transparent: true, opacity: 0, fog: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  const strike = (seed) => {
    const rnd = random(seed);
    const points = [];
    const branch = (x, y, end, spread, width) => {
      while (y > end) {
        const nx = x + (rnd() - 0.5) * spread, ny = y - 1.2 - rnd() * 2.6;
        points.push(x - width, y, 0, x + width, y, 0, nx, ny, 0, x + width, y, 0, nx + width * 1.8, ny, 0, nx, ny, 0);
        if (width > 0.1 && rnd() < 0.24) branch(nx, ny, ny - 6 - rnd() * 8, spread * 1.3, width * 0.4);
        x = nx; y = ny;
      }
    };
    branch(0, 34, 0, 3.4, 0.16);
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  };
  strike(4);
  return { mesh, material, strike };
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
    const a = j * w + i;
    index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const wall = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.DoubleSide }));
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

/* ---------- The core: SPS ---------- */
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
