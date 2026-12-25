// The home page dive: one camera falling through every world the studio makes.
// The page is complete without this file; it only draws behind the text.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { backdrop, clouds, emblem } from "./sky.js";
import { core, lightning, pasture, sea, seaHeight, shaft, shelf, specks } from "./places.js";
import { clamp, glow, glowTexture, lerp, random, smooth } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);

// One entry per section of the page, top to bottom.
// eye/look: camera. mark: emblem in camera space [x, y, z, scale]. tall: the same for portrait screens.
const STAGES = [
  { // sky
    eye: V(0, 0, 9), look: V(0, 0.4, 0), mark: [1.72, 0.42, -7.4, 1.12], tall: { eye: V(0, 0, 9), look: V(0, 0, 0), mark: [0, 1.0, -8, 0.68] },
    top: "#0f3a8e", mid: "#3f86d8", low: "#ffd3a6", haze: "#cfe0f2", fog: 0.004, sun: 0.75, key: 3.1, keyColor: "#fff1dc", fill: 1.5, sky: "#bcd9ff", ground: "#e7b98e",
  },
  { // pasture
    eye: V(-8.5, -50.5, 27), look: V(-6.2, -61.4, 0), mark: null, tall: { eye: V(4.6, -47, 37), look: V(4.6, -67.5, 0), mark: null },
    top: "#1c63bd", mid: "#58aee8", low: "#d9f2ea", haze: "#bfe3ee", fog: 0.004, sun: 0.35, key: 3.4, keyColor: "#fff3d8", fill: 1.7, sky: "#cfeaff", ground: "#86a860",
  },
  { // storm
    eye: V(-7, -125.8, 25), look: V(-5.6, -127, 0), mark: null, tall: { eye: V(5.4, -123, 32), look: V(5.4, -130.5, 0), mark: null },
    top: "#0a141d", mid: "#1f3440", low: "#5f7d82", haze: "#4f6a70", fog: 0.012, sun: 0, key: 2.6, keyColor: "#d8ecf2", fill: 1.9, sky: "#a9c6cf", ground: "#2c545c",
  },
  { // shaft
    eye: V(-7, -225.6, 20.5), look: V(-4.6, -231.4, 0), mark: null, tall: { eye: V(5.6, -222.5, 24), look: V(5.6, -236.8, 0), mark: null },
    top: "#140a08", mid: "#2a140d", low: "#3d1a0d", haze: "#2c130c", fog: 0.015, sun: 0, key: 0.85, keyColor: "#ffe9cf", fill: 0.62, sky: "#a9a4ac", ground: "#5a3024",
  },
  { // core
    eye: V(-6, -352, 24), look: V(-5, -358.4, 0), mark: [1.78, 0.98, -7.4, 1.0], tall: { eye: V(6.4, -347, 40), look: V(6.4, -371, 0), mark: [0, 1.55, -8, 0.66] },
    top: "#100303", mid: "#2c0603", low: "#741104", haze: "#3a0803", fog: 0.006, sun: 0, key: 0.9, keyColor: "#ff9a6a", fill: 0.7, sky: "#a8341a", ground: "#ff3a12",
  },
];
for (const s of STAGES) for (const k of ["top", "mid", "low", "haze", "keyColor", "sky", "ground"]) s[k] = C(s[k]);

const PASTURE = V(4.6, -61, 0), SEA = -130, SHIP = V(5.6, SEA, -6), SHAFT = -158, RIG = V(5.4, -234, -4), CORE = V(6.4, -367.5, -9);

function start(canvas) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const small = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !small;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#ffffff", 0.004);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  scene.add(camera);

  const texture = glowTexture();
  const back = backdrop();
  scene.add(back.mesh);
  const hemi = new THREE.HemisphereLight("#fff", "#fff", 1);
  const key = new THREE.DirectionalLight("#fff", 3);
  key.castShadow = !small;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.05;
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90 });
  scene.add(hemi, key, key.target);

  const mark = emblem(renderer);
  camera.add(mark.group);
  const markGlow = glow(texture, "#ff2a0a", 7, 0);
  markGlow.position.z = -0.6;
  mark.group.add(markGlow);

  // Places. Each is only drawn while the camera is near it.
  const rnd = random(31);
  const bright = [];
  for (let i = 0; i < 210; i++) { // the sea of clouds under the hero
    const z = 1 - rnd() ** 0.7 * 78;
    bright.push([(rnd() - 0.5) * (24 - z * 1.7), -4.6 - rnd() * 2.6 + z * 0.03, z, 3.2 + rnd() * 4.4 - z * 0.13]);
  }
  for (let i = 0; i < 60; i++) { // drifting around the pasture
    const z = -14 - rnd() * 50;
    bright.push([(rnd() - 0.5) * 110, -76 + rnd() * 14 + z * 0.06, z, 9 + rnd() * 12]);
  }
  const white = clouds(bright, "#ffffff", "#7fa3d6");
  const dark = [];
  for (let i = 0; i < 120; i++) { // the storm ceiling
    const z = 4 - rnd() * 74;
    dark.push([(rnd() - 0.5) * (44 - z * 1.3), -101 - rnd() * 9 - Math.max(0, -z - 30) * 0.12, z, 14 + rnd() * 16]);
  }
  const storm = clouds(dark, "#83979d", "#1c2a33");
  scene.add(white.mesh, storm.mesh);

  const field = pasture();
  field.group.position.copy(PASTURE);
  const water = sea();
  water.mesh.position.set(0, SEA, -40);
  const bolt = lightning();
  bolt.mesh.position.set(-14, SEA + 1, -72);
  const ship = new THREE.Group();
  const fleet = new THREE.Group();
  const pit = shaft(172, texture);
  pit.position.y = SHAFT;
  const ground = shelf();
  const rigGroup = new THREE.Group();
  rigGroup.position.copy(RIG);
  rigGroup.add(ground);
  const lampLight = new THREE.PointLight("#fff0da", 420, 40, 1.7);
  lampLight.position.set(-7, 8, 10);
  const deepLight = new THREE.PointLight("#ff4a14", 520, 60, 1.7);
  deepLight.position.set(-6, -22, 2);
  rigGroup.add(lampLight, deepLight);
  const heart = core(texture);
  heart.group.position.copy(CORE);
  const bubbles = specks(160, [40, 44, 30], "#a8e6e2", 13, 5);
  bubbles.mesh.position.set(0, -150, -4);
  const dust = specks(260, [44, 60, 34], "#ffb46a", 7, 0.7);
  dust.mesh.position.set(0, -232, 0);
  const embers = specks(320, [60, 60, 44], "#ff6a2a", 11, 2.4);
  embers.mesh.position.set(0, -350, 0);
  scene.add(field.group, water.mesh, water.rain, bolt.mesh, ship, fleet, pit, rigGroup, heart.group, bubbles.mesh, dust.mesh, embers.mesh);
  const zones = [
    [white.mesh, 40, -92], [storm.mesh, -76, -134], [field.group, -22, -100],
    [water.mesh, -88, -176], [water.rain, -98, SEA + 0.5], [ship, -92, -160], [fleet, -92, -140],
    [pit, -134, -348], [rigGroup, -186, -272], [dust.mesh, -180, -300], [bubbles.mesh, SEA, -188], [heart.group, -286, -500], [embers.mesh, -290, -500],
  ];

  // Models arrive after the first frame.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = (name) => loader.loadAsync(new URL(`../assets/world/${name}.glb`, import.meta.url).href);
  let auger;
  const loaded = [
    load("animals").then(({ scene: s }) => field.setAnimals(s)),
    load("galleon").then(({ scene: s }) => {
      s.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        o.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
        if (o.name === "sails") o.material.color.set("#fff4e0");
        if (o.name === "glow") { o.material.emissive.set("#ffb04a"); o.material.emissiveIntensity = 2.4; }
      });
      s.scale.setScalar(0.155);
      const lamps = [[0, 23, 43], [-6, 10, 20], [6, 10, 0]].map(([x, y, z]) => {
        const l = glow(texture, "#ffae52", 22, 0.7);
        l.position.set(x, y, z);
        return l;
      });
      s.add(...lamps);
      ship.add(s);
      // Two rivals, far off in the murk.
      [[-26, -46, 0.5], [30, -66, 0.75]].forEach(([x, z, turn]) => {
        const rival = s.clone();
        rival.userData = { x, z, turn };
        fleet.add(rival);
      });
    }),
    load("rig").then(({ scene: s }) => {
      s.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = 0.1; } });
      auger = s.getObjectByName("Auger");
      auger.userData.y = auger.position.y;
      s.scale.setScalar(0.62);
      s.position.set(-4.2, 0.05, 2);
      s.rotation.y = 0.3;
      rigGroup.add(s);
    }),
  ];

  /* ---------- Page position ---------- */
  const sections = [...document.querySelectorAll("[data-stage]")];
  const gauge = [...document.querySelectorAll("[data-gauge]")];
  const rail = document.querySelector(".gauge");
  const header = document.querySelector(".site-header");
  let tops = [], end = Infinity, view = 1, wide = true, active = -1;
  const measure = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    view = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    wide = camera.aspect > 0.95;
    // Portrait screens see more when they are narrow, so the subject always fits.
    camera.fov = wide ? 42 : clamp(46 * (0.56 / camera.aspect) ** 0.5, 40, 58);
    camera.updateProjectionMatrix();
    back.uniforms.aspect.value = camera.aspect;
    const ratio = renderer.getPixelRatio() * (height / 900);
    for (const s of [bubbles, dust, embers]) s.uniforms.ratio.value = ratio;
    tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
    end = sections.at(-1).getBoundingClientRect().bottom + scrollY;
  };
  // 0 = sky ... 4 = core. The camera drifts while a section's text is up, then falls to the next.
  const target = () => {
    let i = 0;
    while (i < tops.length - 1 && scrollY >= tops[i + 1]) i++;
    if (i === tops.length - 1) return i;
    const f = clamp((scrollY - tops[i]) / (tops[i + 1] - tops[i]), 0, 1);
    return i + 0.05 * Math.min(f / 0.42, 1) + 0.95 * smooth(0.42, 1, f);
  };
  const showText = () => {
    let now = 0;
    sections.forEach((s, i) => {
      const local = (scrollY - tops[i]) / view;
      const last = i === sections.length - 1;
      const o = (i === 0 ? 1 : smooth(-0.42, -0.08, local)) * (last ? 1 - smooth(0.74, 0.96, local) : 1 - smooth(0.72, 1.1, local));
      s.style.setProperty("--show", o.toFixed(3));
      s.toggleAttribute("data-away", o < 0.05);
      if (local > -0.5) now = i;
    });
    rail?.toggleAttribute("data-away", scrollY + view * 0.6 > end);
    header?.toggleAttribute("data-solid", scrollY + view * 0.3 > end);
    if (now !== active) {
      active = now;
      gauge.forEach((g, i) => (i === now ? g.setAttribute("aria-current", "true") : g.removeAttribute("aria-current")));
    }
  };

  /* ---------- Frame ---------- */
  const eye = V(0, 0, 0), look = V(0, 0, 0), eye2 = V(0, 0, 0), look2 = V(0, 0, 0);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let held = null;
  let depth = null, speed = 0, clock = 0, last = 0, flash = 0, nextFlash = 3, seed = 4;
  const mixColor = (out, a, b, t) => out.copy(a).lerp(b, t);

  const draw = (dt) => {
    const goal = held ?? target();
    const before = depth ?? goal;
    depth = held !== null || depth === null || still.matches ? goal : before + (goal - before) * (1 - Math.exp(-dt * 5.5));
    speed = lerp(speed, dt ? Math.abs(depth - before) / dt : 0, 0.12);
    clock += dt;
    const t = clock;
    const i = Math.min(Math.floor(depth), STAGES.length - 2), f = depth - i;
    const a = STAGES[i], b = STAGES[i + 1];
    const pa = wide ? a : a.tall, pb = wide ? b : b.tall;

    mouse.sx = lerp(mouse.sx, mouse.x, 1 - Math.exp(-dt * 3));
    mouse.sy = lerp(mouse.sy, mouse.y, 1 - Math.exp(-dt * 3));
    eye.copy(pa.eye).lerp(eye2.copy(pb.eye), f);
    look.copy(pa.look).lerp(look2.copy(pb.look), f);
    // Look further down while falling.
    const fall = Math.sin(Math.PI * clamp(f, 0, 1)) ** 2;
    look.y -= fall * 5;
    eye.x += mouse.sx * 0.55;
    eye.y -= mouse.sy * 0.35;
    camera.position.copy(eye);
    camera.lookAt(look);
    const y = eye.y;

    /* colours and light */
    const u = back.uniforms;
    mixColor(u.top.value, a.top, b.top, f);
    mixColor(u.mid.value, a.mid, b.mid, f);
    mixColor(u.low.value, a.low, b.low, f);
    u.sun.value.z = lerp(a.sun, b.sun, f);
    mixColor(scene.fog.color, a.haze, b.haze, f);
    scene.fog.density = lerp(a.fog, b.fog, f);
    mixColor(hemi.color, a.sky, b.sky, f);
    mixColor(hemi.groundColor, a.ground, b.ground, f);
    hemi.intensity = lerp(a.fill, b.fill, f);
    mixColor(key.color, a.keyColor, b.keyColor, f);
    key.intensity = lerp(a.key, b.key, f);
    // Under water everything turns teal until the sea floor.
    const wet = smooth(SEA + 0.6, SEA - 2, y) * (1 - smooth(-158, -176, y));
    if (wet > 0) {
      const teal = eye2.set(0.035, 0.2, 0.235);
      const tint = new THREE.Color(teal.x, teal.y, teal.z);
      for (const c of [u.top.value, u.mid.value, u.low.value, scene.fog.color]) c.lerp(tint, wet * 0.9);
      u.top.value.lerp(C("#5fb9bb"), wet * smooth(-150, SEA, y) * 0.7);
      scene.fog.density = lerp(scene.fog.density, 0.03, wet);
    }
    key.position.set(eye.x + 14, y + 26, 18);
    key.target.position.set(eye.x + 8, y - 6, -4);

    /* lightning: rare, single and soft */
    if (!still.matches && y < -96 && y > SEA) {
      if (t > nextFlash) { flash = 1; nextFlash = t + 6 + rnd() * 6; bolt.strike(++seed); bolt.mesh.position.x = -34 + rnd() * 44; }
    }
    flash = Math.max(0, flash - dt * 1.7);
    const lit = flash * flash;
    hemi.intensity += lit * 1.6;
    bolt.material.opacity = lit > 0.2 ? lit : 0;
    bolt.mesh.visible = lit > 0.2;
    if (y < -90 && y > SEA) for (const c of [u.mid.value, u.low.value]) c.lerp(C("#a9c6d0"), lit * 0.22);

    for (const [object, from, to] of zones) object.visible = y < from && y > to;

    white.uniforms.time.value = storm.uniforms.time.value = t;
    white.uniforms.haze.value.copy(u.low.value).lerp(u.mid.value, 0.35);
    white.uniforms.shadow.value.set("#7fa3d6").lerp(C("#7f98ad"), smooth(-62, -84, y));
    storm.uniforms.haze.value.copy(u.low.value);
    storm.uniforms.flash.value = lit * 0.5;
    if (field.group.visible) { field.update(t); field.group.position.y = PASTURE.y + Math.sin(t * 0.5) * 0.25; }
    if (water.mesh.visible) {
      const w = water.uniforms;
      w.time.value = t;
      w.haze.value.copy(scene.fog.color);
      w.flash.value = lit;
      const heading = 1.02;
      w.ship.value.set(SHIP.x, SHIP.z, heading, 1);
      const sail = (o, x, z, turn, size) => {
        const dx = Math.sin(turn) * 5 * size, dz = Math.cos(turn) * 5 * size;
        const fore = seaHeight(x - dx, z - dz, t), aft = seaHeight(x + dx, z + dz, t), mid = seaHeight(x, z, t);
        const side = seaHeight(x + dz * 0.4, z - dx * 0.4, t) - seaHeight(x - dz * 0.4, z + dx * 0.4, t);
        o.rotation.set(0, turn, 0);
        o.rotateX(Math.atan2(fore - aft, 10 * size) * 0.7);
        o.rotateZ(side * 0.09 / size + Math.sin(t * 0.7) * 0.04);
        return (fore + aft + mid) / 3;
      };
      ship.position.set(SHIP.x, SEA + sail(ship, SHIP.x, SHIP.z, heading, 1) + 0.1, SHIP.z);
      for (const rival of fleet.children) {
        const { x, z, turn } = rival.userData;
        rival.position.set(x, SEA + sail(rival, x, z, turn, 1), z);
      }
      water.rainUniforms.time.value = still.matches ? 0 : t;
      water.rainUniforms.base.value.set(eye.x, y, eye.z - 4);
      water.rainUniforms.amount.value = smooth(-104, -112, y) * (1 - smooth(SEA + 2, SEA, y));
    }
    if (auger && rigGroup.visible) {
      auger.rotation.y = -t * 2.6;
      auger.position.y = auger.userData.y - 1.2 + Math.sin(t * 0.8) * 0.8;
    }
    lampLight.intensity = 420 * (0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 5.3));
    if (heart.group.visible) heart.update(t);
    for (const s of [bubbles, dust, embers]) s.uniforms.time.value = t;

    /* the emblem: open in the sky, a dive past the camera in every fall, red at the core */
    const dive = fall;
    const fit = wide ? Math.min(1, camera.aspect / 1.55) : 1;
    const m = mark.group;
    const high = 4.6, linger = (v) => v * v * v * 0.8 + v * 0.2;
    const from = pa.mark ?? [0, high, -8, 0.8], to = pb.mark ?? [0, -high, -8, 0.8];
    let my;
    if (pa.mark) my = lerp(from[1], -high, f * f);
    else if (pb.mark) my = lerp(high, to[1], smooth(0.15, 1, f));
    else my = -high * linger(f * 2 - 1);
    m.position.set(lerp(from[0], to[0], smooth(0, 0.7, f)) * fit, my + Math.sin(t * 0.9) * 0.05, lerp(from[2], to[2], f));
    m.scale.setScalar(lerp(from[3], to[3], f) * lerp(0.82, 1, fit));
    m.visible = Math.abs(my) < high - 0.05;
    const settle = (pa.mark ? 1 - smooth(0, 0.4, f) : 0) + (pb.mark ? smooth(0.6, 1, f) : 0);
    m.rotation.set(-0.1 + mouse.sy * 0.12, mouse.sx * 0.3 - 0.24 * settle * (wide ? 1 : 0.4) + Math.sin(t * 0.45) * 0.07 + Math.sin(f * Math.PI * 2) * 0.7 * (1 - settle), Math.sin(t * 0.6) * 0.02);
    mark.uniforms.fold.value = clamp((1 - settle) * 1.05 + Math.min(speed * 0.2, 0.2), 0, 1.15);
    mark.uniforms.beat.value = Math.sin(t * 1.25) * 0.6 * settle;
    mark.uniforms.heat.value = smooth(3.45, 3.98, depth);
    mark.uniforms.time.value = t;
    markGlow.material.opacity = smooth(3.45, 3.98, depth) * 0.3;
    mark.material.envMapIntensity = lerp(1, 0.12, clamp((depth - 1.2) / 2.4, 0, 1));

    renderer.render(scene, camera);
  };

  /* ---------- Loop ---------- */
  let running = false, dirty = true, onScreen = true, frame = 0;
  const tick = (now) => {
    frame = 0;
    if (!running) return;
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    last = now;
    if (still.matches) { if (dirty) { dirty = false; draw(0); } } else draw(dt);
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    const go = onScreen && !document.hidden;
    if (go && !running) { running = true; last = performance.now(); dirty = true; frame ||= requestAnimationFrame(tick); }
    if (!go) running = false;
  };
  addEventListener("scroll", () => { dirty = true; showText(); }, { passive: true });
  new ResizeObserver(() => { measure(); showText(); dirty = true; }).observe(document.body);
  addEventListener("resize", () => { measure(); showText(); dirty = true; });
  document.addEventListener("visibilitychange", wake);
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; wake(); }).observe(document.querySelector(".dive"));
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; document.documentElement.classList.remove("has-world"); });
  canvas.addEventListener("webglcontextrestored", () => { document.documentElement.classList.add("has-world"); wake(); });

  if (still.matches) clock = 4;
  measure();
  showText();
  draw(0);
  document.documentElement.classList.add("has-world");
  rail?.removeAttribute("hidden");
  wake();
  loaded.forEach((p) => p.catch(() => {}).then(() => { dirty = true; }));
  return Promise.allSettled(loaded).then(async () => {
    // Compile what is still out of sight now, so the first fall does not stutter.
    const hidden = zones.filter(([o]) => !o.visible).map(([o]) => o);
    hidden.forEach((o) => { o.visible = true; });
    const ready = renderer.compileAsync(scene, camera);
    hidden.forEach((o) => { o.visible = false; });
    dirty = true;
    await ready;
    // Draw each place once while idle: this uploads its models before the fall reaches it.
    for (let i = 1; i < STAGES.length; i++) {
      await new Promise((done) => (window.requestIdleCallback ?? setTimeout)(done, { timeout: 400 }));
      const at = depth;
      held = i;
      draw(0);
      held = null;
      depth = at;
      draw(0);
    }
    // For src/stills.mjs: draw one view and return it as an image.
    return {
      shot({ at, width, height, eye: e, look: l, mark: show = false, time = 4 }) {
        running = false;
        const s = STAGES[Math.round(at)];
        const saved = { eye: s.eye, look: s.look };
        if (e) s.eye = V(...e);
        if (l) s.look = V(...l);
        renderer.setPixelRatio(1);
        renderer.setSize(width, height, false);
        camera.aspect = back.uniforms.aspect.value = width / height;
        wide = true;
        camera.updateProjectionMatrix();
        clock = time; nextFlash = 1e9;
        held = at;
        draw(0.0001);
        held = null;
        mark.group.visible = show && mark.group.visible;
        renderer.render(scene, camera);
        Object.assign(s, saved);
        return canvas.toDataURL("image/png");
      },
    };
  });
}

const canvas = document.querySelector("#world");
if (canvas) {
  try {
    window.worldReady = start(canvas);
  } catch {
    // No WebGL: the still images in the page stay visible.
    document.documentElement.classList.remove("has-world");
    document.documentElement.classList.add("no-world");
  }
}
