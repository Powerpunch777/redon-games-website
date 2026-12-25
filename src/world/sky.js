import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { pieces } from "../emblem.mjs";
import { GLSL_NOISE, clamp, noise, random, smooth } from "./kit.js";

// Full-screen gradient behind everything. Its colours follow the depth.
export function backdrop() {
  const uniforms = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
    sun: { value: new THREE.Vector3(0.72, 0.42, 0) }, sunColor: { value: new THREE.Color("#fff0d2") }, aspect: { value: 1 },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }",
    fragmentShader: /* glsl */ `
      varying vec2 v; uniform vec3 top, mid, low, sun, sunColor; uniform float aspect;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = mix(low, mid, smoothstep(0., .5, v.y)); c = mix(c, top, smoothstep(.42, 1., v.y));
        float d = length((v - sun.xy) * vec2(aspect, 1.));
        c += sunColor * sun.z * (.5 * exp(-d * 3.2) + .5 * exp(-d * 14.));
        c += (h(gl_FragCoord.xy) - .5) / 420.;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

// One cumulus puff. Red holds the light on it, green its density.
function puffTexture() {
  const size = 192;
  const lobes = [];
  const rnd = random(8);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    lobes.push([0.5 + Math.cos(a) * r * 0.27, 0.46 + Math.abs(Math.sin(a)) * r * 0.2, 0.08 + rnd() * 0.09]);
  }
  const density = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = 1 - y / size;
    const warp = (noise(u * 7, v * 7, 1) - 0.5) * 0.07 + (noise(u * 17, v * 17, 5) - 0.5) * 0.045 + (noise(u * 38, v * 38, 9) - 0.5) * 0.02;
    let d = 0;
    for (const [cx, cy, r] of lobes) {
      const q = Math.hypot(u + warp - cx, (v + warp * 0.8 - cy) * 1.12) / r;
      if (q < 1.5) d += (1 - q / 1.5) ** 2 * 1.5;
    }
    const edge = smooth(0.5, 0.36, Math.hypot(u - 0.5, v - 0.5));
    density[y * size + x] = clamp(d, 0, 3) * edge * smooth(0.26, 0.46, v + warp);
  }
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => density[clamp(y, 0, size - 1) * size + clamp(x, 0, size - 1)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let cover = 0; // how much cloud lies between this point and the sun, up and to the right
    for (let k = 1; k <= 9; k++) cover += at(x + k * 2, y - k * 4);
    const i = ((size - 1 - y) * size + x) * 4;
    data[i] = 255 * Math.exp(-cover * 0.13);
    data[i + 1] = 255 * clamp(at(x, y) * 1.25, 0, 1);
    data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Billboards sorted back to front once: the camera travels straight down, so the order holds.
export function clouds(list, light, shadow) {
  list.sort((a, b) => a[2] - b[2]);
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  geometry.instanceCount = list.length;
  const place = new Float32Array(list.length * 4);
  const vary = new Float32Array(list.length * 2);
  const rnd = random(9);
  list.forEach(([x, y, z, s], i) => {
    place.set([x, y, z, s], i * 4);
    vary.set([(rnd() - 0.5) * 0.3, rnd()], i * 2);
  });
  geometry.setAttribute("place", new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute("vary", new THREE.InstancedBufferAttribute(vary, 2));
  const uniforms = {
    map: { value: puffTexture() }, time: { value: 0 },
    light: { value: new THREE.Color(light) }, shadow: { value: new THREE.Color(shadow) },
    haze: { value: new THREE.Color() }, flash: { value: 0 },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 place; attribute vec2 vary; varying vec2 v; varying float far; varying float near; uniform float time;
      void main(){
        v = uv;
        vec3 p = place.xyz; p.x += sin(time * .05 + vary.y * 40.) * 1.6;
        vec4 q = viewMatrix * vec4(p, 1.);
        float c = cos(vary.x), s = sin(vary.x);
        q.xy += mat2(c, s, -s, c) * position.xy * place.w * vec2(1.5 + vary.y * .6, 1.25);
        far = smoothstep(20., 90., -q.z); near = smoothstep(1., 7., -q.z);
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 light, shadow, haze; uniform float flash; varying vec2 v; varying float far, near;
      void main(){
        vec4 t = texture2D(map, v);
        vec3 c = mix(shadow, light, smoothstep(.05, .85, t.r)) + flash * vec3(.5, .56, .62) * (.4 + t.r);
        gl_FragColor = vec4(mix(c, haze, far * .7), smoothstep(0., .8, t.g) * near * .97);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function emblem(renderer) {
  const loader = new SVGLoader();
  const parsed = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg">${pieces.map((d) => `<path d="${d}"/>`).join("")}</svg>`);
  const scale = 4 / 989;
  const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  const uniforms = { fold: { value: 0 }, beat: { value: 0 }, heat: { value: 0 }, time: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({
    color: "#f7f8fb", roughness: 0.24, metalness: 0.35, envMap: env, envMapIntensity: 0.95, fog: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float fold, beat; varying vec3 vLocal;")
      .replace("#include <begin_vertex>", /* glsl */ `
        vec3 transformed = position; vLocal = position;
        float reach = max(0., abs(position.x) - .3);
        transformed.x -= sign(position.x) * fold * reach * .42;
        transformed.y += fold * reach * .62 + beat * reach * reach * .12;
        transformed.z -= fold * reach * reach * .3 + abs(beat) * reach * .05;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float heat, time; varying vec3 vLocal;\n${GLSL_NOISE}`)
      .replace("#include <emissivemap_fragment>", /* glsl */ `
        float ember = .65 + .6 * fbm(vLocal * 3. + vec3(0., -time * .5, 0.));
        totalEmissiveRadiance += heat * ember * mix(vec3(.86, .03, .008), vec3(1., .3, .06), smoothstep(-.25, -.62, vLocal.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .008, .004), heat);`);
  };
  const group = new THREE.Group();
  const tessellate = new TessellateModifier(0.12, 5);
  parsed.paths.forEach((path) => {
    const shapes = path.toShapes();
    let geometry = new THREE.ExtrudeGeometry(shapes, {
      depth: 26, bevelEnabled: true, bevelThickness: 7, bevelSize: 2.6, bevelOffset: -2.2, bevelSegments: 2, curveSegments: 10,
    });
    geometry.translate(-984, -820, -13);
    // SVG y points down: turn the piece around x so the winding stays correct.
    geometry.rotateX(Math.PI);
    geometry.scale(scale, scale, scale);
    geometry = tessellate.modify(geometry);
    group.add(new THREE.Mesh(geometry, material));
  });
  return { group, uniforms, material };
}
