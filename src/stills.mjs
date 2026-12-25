// Renders the still pictures used across the site from the live 3D scene.
//   npm install --no-save puppeteer-core sharp
//   npm run preview     (in another terminal)
//   CHROME=/path/to/chrome node src/stills.mjs
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const assets = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--enable-gpu", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900 });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "load" });

// Rendered at twice the size, then scaled down for clean edges.
async function shot(name, view, width = 1600, height = 900, quality = 80) {
  const url = await page.evaluate(async (v) => (await window.worldReady).shot(v), { ...view, width: width * 2, height: height * 2 });
  const image = sharp(Buffer.from(url.split(",")[1], "base64")).resize(width, height);
  await writeFile(assets(name), await (name.endsWith(".jpg") ? image.jpeg({ quality: 86 }) : image.webp({ quality })).toBuffer());
}

await shot("still-sky.webp", { at: 0, mark: true });
await shot("still-stop-animals.webp", { at: 1 });
await shot("still-storm-passage.webp", { at: 2 });
await shot("still-dig-to-the-core.webp", { at: 3 });
await shot("still-core.webp", { at: 4, mark: true });
await shot("og.jpg", { at: 0, mark: true }, 1200, 630);

await shot("clouds.webp", { at: 0, eye: [0, 1.5, 9], look: [0, -1.6, -8] }, 1920, 900);
await shot("art-stop-animals.webp", { at: 1, eye: [-7, -56.5, 17], look: [-0.5, -60.4, 0], time: 9.1 }, 1920, 1080);
await shot("art-storm-passage.webp", { at: 2, eye: [-9, -127, 12], look: [0.5, -124.8, -5], time: 7 }, 1920, 1080);
await shot("art-dig-to-the-core.webp", { at: 3, eye: [-6, -230.6, 15], look: [-2.6, -230, -3], time: 6 }, 1920, 1080);
await shot("art-sps.webp", { at: 4, eye: [-9, -354, 24], look: [-5, -362.5, -4] }, 1920, 900);

await shot("storm-stern.webp", { at: 2, eye: [18.5, -124, 9.5], look: [6, -125, -7], time: 11 }, 1280, 800);
await shot("storm-bow.webp", { at: 2, eye: [-7.5, -127.6, 7], look: [3, -125.2, -5], time: 15 }, 1280, 800);
await shot("storm-rivals.webp", { at: 2, eye: [2, -112, 26], look: [0, -129, -22], time: 5 }, 1280, 800);

for (const slug of ["stop-animals", "storm-passage", "dig-to-the-core"]) {
  await sharp(assets(`art-${slug}.webp`)).resize(276, 180, { position: "right" }).webp({ quality: 78 }).toFile(assets(`thumb-${slug}.webp`));
}
await sharp(assets("redon-hero-1500.webp")).resize(276, 180, { position: "right" }).webp({ quality: 78 }).toFile(assets("thumb-rg-01.webp"));
await browser.close();
