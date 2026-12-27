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
await page.goto(process.env.SITE ?? "http://127.0.0.1:4173/", { waitUntil: "load" });

// Rendered at twice the size, then scaled down for clean edges.
async function shot(name, view, width = 1600, height = 900, quality = 80) {
  const url = await page.evaluate(async (v) => (await window.worldReady).shot(v), { ...view, width: width * 2, height: height * 2 });
  const image = sharp(Buffer.from(url.split(",")[1], "base64")).resize(width, height);
  await writeFile(assets(name), await (name.endsWith(".jpg") ? image.jpeg({ quality: 86 }) : image.webp({ quality })).toBuffer());
}

await shot("still-sky.webp", { at: 0, mark: true });
await shot("still-stop-animals.webp", { at: 1 });
await shot("still-dig-to-the-core.webp", { at: 2 });
await shot("still-core.webp", { at: 3, mark: true });
await shot("og.jpg", { at: 0, mark: true }, 1200, 630);

await shot("clouds.webp", { at: 0, eye: [0, 1.5, 9], look: [0, -1.6, -8] }, 1920, 900);
await shot("art-stop-animals.webp", { at: 1, eye: [-7, -56.5, 17], look: [-0.5, -60.4, 0], time: 9.1 }, 1920, 1080);
await shot("art-dig-to-the-core.webp", { at: 2, eye: [-6, -178.6, 15], look: [-2.6, -178, -3], time: 6 }, 1920, 1080);
await shot("art-sps.webp", { at: 3, eye: [-9, -302, 24], look: [-5, -310.5, -4] }, 1920, 900);

for (const slug of ["stop-animals", "dig-to-the-core"]) {
  await sharp(assets(`art-${slug}.webp`)).resize(276, 180, { position: "right" }).webp({ quality: 78 }).toFile(assets(`thumb-${slug}.webp`));
}
await browser.close();
