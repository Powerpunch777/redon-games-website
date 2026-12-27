// The home page dive: one camera falling through every world the studio makes.
// The page is complete without this file; it only draws behind the text.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { backdrop, clouds, emblem } from "./sky.js";
import { core, land, pasture, shaft, shelf, specks } from "./places.js";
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
  { // shaft
    eye: V(-7, -173.6, 20.5), look: V(-4.6, -179.4, 0), mark: null, tall: { eye: V(5.6, -170.5, 24), look: V(5.6, -184.8, 0), mark: null },
    top: "#140a08", mid: "#2a140d", low: "#3d1a0d", haze: "#2c130c", fog: 0.015, sun: 0, key: 0.85, keyColor: "#ffe9cf", fill: 0.62, sky: "#a9a4ac", ground: "#5a3024",
  },
  { // core
    eye: V(-6, -300, 24), look: V(-5, -306.4, 0), mark: [1.78, 0.98, -7.4, 1.0], tall: { eye: V(6.4, -295, 44), look: V(6.4, -317.5, 0), mark: [0, 2.3, -8, 0.72] },
    top: "#100303", mid: "#2c0603", low: "#741104", haze: "#3a0803", fog: 0.006, sun: 0, key: 0.9, keyColor: "#ff9a6a", fill: 0.7, sky: "#a8341a", ground: "#ff3a12",
  },
];
for (const s of STAGES) for (const k of ["top", "mid", "low", "haze", "keyColor", "sky", "ground"]) s[k] = C(s[k]);

const PASTURE = V(4.6, -61, 0), SHAFT = -106, RIG = V(5.4, -182, -4), CORE = V(6.4, -315.5, -9);

function start(canvas) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const small = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !small;
  renderer.debug.checkShaderErrors = false; // checking waits for the graphics driver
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
  scene.add(white.mesh);

  const field = pasture();
  field.group.position.copy(PASTURE);
  const pit = shaft(172, texture);
  pit.position.y = SHAFT;
  const meadow = land();
  meadow.position.y = SHAFT;
  const ground = shelf();
  const rigGroup = new THREE.Group();
  rigGroup.position.copy(RIG);
  rigGroup.add(ground);
  // These two lights never leave the scene: when the number of lights changes, every
  // shader has to be built again, which froze the fall. Out of range they are set to 0.
  const lampLight = new THREE.PointLight("#fff0da", 0, 40, 1.7);
  lampLight.position.copy(RIG).add(V(-7, 8, 10));
  const deepLight = new THREE.PointLight("#ff4a14", 0, 60, 1.7); // under the rig, then inside the core
  scene.add(lampLight, deepLight);
  const heart = core(texture);
  heart.group.position.copy(CORE);
  const dust = specks(260, [44, 60, 34], "#ffb46a", 7, 0.7);
  dust.mesh.position.set(0, -180, 0);
  const embers = specks(320, [60, 60, 44], "#ff6a2a", 11, 2.4);
  embers.mesh.position.set(0, -298, 0);
  scene.add(field.group, meadow, pit, rigGroup, heart.group, dust.mesh, embers.mesh);
  const zones = [
    [white.mesh, 40, -100], [field.group, -22, -100], [meadow, -30, -150],
    [pit, -56, -296], [rigGroup, -134, -220], [dust.mesh, -128, -248], [heart.group, -234, -500], [embers.mesh, -238, -500],
  ];

  // Models arrive after the first frame.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = (name) => loader.loadAsync(new URL(`../assets/world/${name}.glb`, import.meta.url).href);
  let auger;
  const loaded = [
    load("animals").then(({ scene: s }) => field.setAnimals(s)),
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
  let tops = [], end = Infinity, view = 1, wide = true, active = -1, quality = 1;
  const measure = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    view = innerHeight;
    renderer.setPixelRatio(Math.max(Math.min(devicePixelRatio, small ? 1.6 : 1.75) * quality, 0.6));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    wide = camera.aspect > 0.95;
    // Portrait screens see more when they are narrow, so the subject always fits.
    camera.fov = wide ? 42 : clamp(46 * (0.56 / camera.aspect) ** 0.5, 40, 58);
    camera.updateProjectionMatrix();
    back.uniforms.aspect.value = camera.aspect;
    const ratio = renderer.getPixelRatio() * (height / 900);
    for (const s of [dust, embers]) s.uniforms.ratio.value = ratio;
    tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
    end = sections.at(-1).getBoundingClientRect().bottom + scrollY;
  };
  // 0 = sky ... 3 = core. The camera drifts while a section's text is up, then falls to the next.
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
  let depth = null, speed = 0, clock = 0, last = 0;
  const mixColor = (out, a, b, t) => out.copy(a).lerp(b, t);

  const draw = (dt) => {
    const goal = held ?? target();
    const before = depth ?? goal;
    depth = held !== null || depth === null || still.matches ? goal : before + (goal - before) * (1 - Math.exp(-dt * 8));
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
    key.position.set(eye.x + 14, y + 26, 18);
    key.target.position.set(eye.x + 8, y - 6, -4);

    for (const [object, from, to] of zones) object.visible = y < from && y > to;

    white.uniforms.time.value = t;
    white.uniforms.haze.value.copy(u.low.value).lerp(u.mid.value, 0.35);
    if (field.group.visible) { field.update(t); field.group.position.y = PASTURE.y + Math.sin(t * 0.5) * 0.25; }
    if (auger && rigGroup.visible) {
      auger.rotation.y = -t * 2.6;
      auger.position.y = auger.userData.y - 1.2 + Math.sin(t * 0.8) * 0.8;
    }
    lampLight.intensity = rigGroup.visible ? 420 * (0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 5.3)) : 0;
    if (heart.group.visible) { deepLight.position.copy(CORE); deepLight.distance = 70; deepLight.intensity = 1500; }
    else { deepLight.position.copy(RIG).add(eye2.set(-6, -22, 2)); deepLight.distance = 60; deepLight.intensity = rigGroup.visible ? 520 : 0; }
    if (heart.group.visible) heart.update(t);
    for (const s of [dust, embers]) s.uniforms.time.value = t;

    /* the emblem: open in the sky, a dive past the camera in every fall, red at the core */
    const dive = fall;
    const fit = wide ? Math.min(1, camera.aspect / 1.55) : 1;
    const m = mark.group;
    const high = 4.6, linger = (v) => v * v * v * 0.8 + v * 0.2;
    const from = pa.mark ?? [0, high, -8, 0.8], to = pb.mark ?? [0, -high, -8, 0.8];
    // Wider portrait screens see less height, so the emblem comes down with the frame.
    const rise = wide ? 1 : Math.min(1, Math.tan(camera.fov * Math.PI / 360) / 0.475);
    let my;
    if (pa.mark) my = lerp(from[1] * rise, -high, f * f);
    else if (pb.mark) my = lerp(high, to[1] * rise, smooth(0.15, 1, f));
    else my = -high * linger(f * 2 - 1);
    m.position.set(lerp(from[0], to[0], smooth(0, 0.7, f)) * fit, my + Math.sin(t * 0.9) * 0.05, lerp(from[2], to[2], f));
    m.scale.setScalar(lerp(from[3], to[3], f) * lerp(0.82, 1, fit));
    m.visible = Math.abs(my) < high - 0.05;
    const settle = (pa.mark ? 1 - smooth(0, 0.4, f) : 0) + (pb.mark ? smooth(0.6, 1, f) : 0);
    m.rotation.set(-0.1 + mouse.sy * 0.12, mouse.sx * 0.3 - 0.24 * settle * (wide ? 1 : 0.4) + Math.sin(t * 0.45) * 0.07 + Math.sin(f * Math.PI * 2) * 0.7 * (1 - settle), Math.sin(t * 0.6) * 0.02);
    mark.uniforms.fold.value = clamp((1 - settle) * 1.05 + Math.min(speed * 0.2, 0.2), 0, 1.15);
    mark.uniforms.beat.value = Math.sin(t * 1.25) * 0.6 * settle;
    mark.uniforms.heat.value = smooth(2.45, 2.98, depth);
    mark.uniforms.time.value = t;
    markGlow.material.opacity = smooth(2.45, 2.98, depth) * 0.3;
    mark.material.envMapIntensity = lerp(1, 0.12, clamp((depth - 1.2) / 1.6, 0, 1));

    renderer.render(scene, camera);
  };

  /* ---------- Loop ---------- */
  let running = false, ready = false, dirty = true, onScreen = true, frame = 0;
  // Slow graphics chips get fewer pixels instead of fewer frames. If that does not help,
  // the limit is elsewhere (a 30 Hz screen, battery saving), so sharpness comes back.
  const LEAST = 0.4;
  let frames = 0, spent = 0, tried = null;
  const pace = (gap) => {
    if (tried === false) return;
    spent += gap;
    if (++frames < 40 && spent < 1200) return;
    const mean = spent / frames;
    frames = spent = 0;
    if (tried && mean > tried.mean * 0.9) { quality = tried.quality; tried = false; measure(); return; }
    tried = null;
    if (mean < 21 || quality <= LEAST) return;
    tried = { mean, quality };
    quality = Math.max(quality * clamp(Math.sqrt(15 / mean), 0.5, 0.9), LEAST);
    measure();
  };
  // Waits until the graphics chip has finished what it was given, and says how long that took.
  const finished = async () => {
    const gl = renderer.getContext(), from = performance.now();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    do await new Promise((done) => setTimeout(done, 3));
    while (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - from < 4000);
    gl.deleteSync(sync);
    return performance.now() - from;
  };
  const cost = async () => {
    let most = 0;
    for (const at of [0, 1]) { held = at; draw(0); most = Math.max(most, await finished()); }
    return most;
  };
  const tick = (now) => {
    frame = 0;
    if (!running) return;
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    if (!still.matches) pace(now - last);
    last = now;
    if (still.matches) { if (dirty) { dirty = false; draw(0); } } else draw(dt);
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    const go = ready && onScreen && !document.hidden;
    if (go && !running) { running = true; last = performance.now(); dirty = true; frame ||= requestAnimationFrame(tick); }
    if (!go) running = false;
  };
  // Once the scene has faded in, the still pictures are dropped so they are not loaded during the fall.
  const show = (on) => {
    const page = document.documentElement.classList;
    page.toggle("has-world", on);
    page.remove("world-shown");
    if (on) setTimeout(() => page.toggle("world-shown", page.contains("has-world")), 900);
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
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; show(false); });
  canvas.addEventListener("webglcontextrestored", () => { if (ready) show(true); wake(); });

  if (still.matches) clock = 4;
  measure();
  showText();
  rail?.removeAttribute("hidden");
  return Promise.allSettled(loaded).then(async () => {
    // The page shows its still pictures until every place is ready, so nothing is left to
    // prepare during the fall: first the shaders, then one hidden drawing along the way per idle moment.
    zones.forEach(([o]) => { o.visible = true; });
    await renderer.compileAsync(scene, camera);
    for (let at = STAGES.length - 1; at >= 0; at -= 0.25) {
      await new Promise((done) => (window.requestIdleCallback ?? setTimeout)(done, { timeout: 200 }));
      held = at;
      draw(0);
      await finished();
    }
    // Start at a sharpness this device can keep up with. Timers are slow in a hidden tab, so do not judge there.
    if (!document.hidden) {
      let ms = await cost();
      if (ms > 24 && !document.hidden) {
        quality = clamp(Math.sqrt(15 / ms), LEAST, 1);
        measure();
        ms = await cost();
      }
      if (ms > 90 && !document.hidden) throw new Error("too slow for 3D");
    }
    held = depth = null;
    draw(0);
    ready = true;
    show(true);
    wake();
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
        clock = time;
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
// No WebGL: the still images in the page stay visible.
function giveUp() {
  document.documentElement.classList.remove("has-world");
  document.documentElement.classList.add("no-world");
}
if (canvas) {
  try {
    window.worldReady = start(canvas);
    window.worldReady.catch(giveUp);
  } catch {
    giveUp();
  }
}
