import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const origin = "https://redongames.com";
const pages = ["/", "/studio/", "/games/", "/games/dig-to-the-core/", "/games/stop-animals/", "/games/storm-passage/", "/sps/", "/download/", "/contact/", "/privacy/", "/terms/", "/security/"];
const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const pageEntries = await Promise.all(pages.map(async (route) => [
  route,
  await read(`.${route}index.html`),
]));
const source = new Map(pageEntries);
const home = source.get("/");
const sps = source.get("/sps/");
const download = source.get("/download/");
const stylesheet = await read("styles.css");
const pageStyles = await read("styles/pages.css");
const play = "https://www.roblox.com/games/101836088541822/Dig-to-the-Core";
const stages = ["sky", "stop-animals", "storm-passage", "dig-to-the-core", "core"];
const sitemap = await read("sitemap.xml");
const previewInstaller = "https://github.com/Powerpunch777/SPS-Desktop-Preview/releases/download/v0.4.90-preview.1/SPS-Desktop-Setup-0.4.90.exe";
const brokenLinks = [];

for (const [route, page] of source) {
  const references = [...page.matchAll(/\b(?:href|src)="([^"]+)"/g)].map(([, value]) => value);
  for (const [, candidates] of page.matchAll(/\bsrcset="([^"]+)"/g)) {
    references.push(...candidates.split(",").map((candidate) => candidate.trim().split(/\s+/)[0]));
  }
  for (const reference of references) {
    const target = new URL(reference, origin + route);
    if (target.origin !== origin) continue;
    const pathname = target.pathname.replace(/index\.html$/, "");
    const targetPage = source.get(pathname);
    if (targetPage) {
      if (target.hash && target.hash !== "#top" && !targetPage.includes(`id="${decodeURIComponent(target.hash.slice(1))}"`)) {
        brokenLinks.push(`${route} → ${reference}`);
      }
      continue;
    }
    try {
      const file = new URL(`.${pathname}`, root);
      if (!(await stat(fileURLToPath(file))).isFile()) brokenLinks.push(`${route} → ${reference}`);
    } catch {
      brokenLinks.push(`${route} → ${reference}`);
    }
  }
}

const checks = [
  ["homepage brand and project links", home.includes("We Build Worlds.") && home.includes("independent game studio") && home.includes(`href="./games/"`) && home.includes('href="./sps/"')],
  ["home dive: five stages in order, each with a still for browsers without WebGL", stages.map((id) => home.indexOf(`<section id="${id}" class="stage`)).every((at, i, all) => at > 0 && (i === 0 || at > all[i - 1])) && (home.match(/class="stage-still"/g) ?? []).length === stages.length],
  ["3D scene bundle and models", home.includes('type="module" src="./scripts/world.js"') && (await Promise.all(["scripts/world.js", "assets/world/animals.glb", "assets/world/galleon.glb", "assets/world/rig.glb"].map((file) => stat(fileURLToPath(new URL(file, root)))))).every((file) => file.isFile())],
  ["home without the 3D scene keeps its stills and text", pageStyles.includes(".has-world .stage-still") && !home.includes("has-world")],
  ["SPS development screenshot", sps.includes("sps-desktop-host-settings.webp") && sps.includes("data-alt-ko=")],
  ["Roblox link on the released game only", source.get("/games/dig-to-the-core/").includes("On Roblox now") && home.includes(play) && ["stop-animals", "storm-passage"].every((slug) => source.get(`/games/${slug}/`).includes("In development"))],
  ["keyboard focus and reduced motion styles", stylesheet.includes(":focus-visible") && stylesheet.includes("prefers-reduced-motion: reduce")],
  ["canonical, Open Graph, and sitemap routes", pageEntries.every(([route, page]) => (
    page.includes(`rel="canonical" href="${origin}${route}"`) &&
    page.includes(`property="og:url" content="${origin}${route}"`) &&
    sitemap.includes(`<loc>${origin}${route}</loc>`)
  ))],
  ["one primary heading and main landmark per page", pageEntries.every(([, page]) => (
    (page.match(/<h1[\s>]/g) ?? []).length === 1 && (page.match(/<main[\s>]/g) ?? []).length === 1
  ))],
  ["two bilingual controls and one responsive navigation per page", pageEntries.every(([, page]) => (
    (page.match(/data-language="ko"/g) ?? []).length === 2 &&
    (page.match(/id="mobile-navigation"/g) ?? []).length === 1 &&
    page.includes('aria-controls="mobile-navigation"') &&
    page.includes("scripts/site.js")
  ))],
  ["local routes, images, and fragment links resolve", brokenLinks.length === 0],
  ["stable distribution remains paused", download.includes("Stable installers are currently unavailable on this website")],
  ["approved installation-test preview", download.includes(previewInstaller) && download.includes("installation and first-launch testing only") && download.includes("Automatic updates are disabled")],
  ["SPS private beta and workflow availability", sps.includes("Private Beta — Development in Progress") && sps.includes("Available plugins vary by build") && sps.includes("Workflow availability depends")],
  ["no public link to internal SPS services or code", pageEntries.every(([, page]) => !page.includes("app.redongames.com") && !page.includes("github.com/Powerpunch777/SPS-Source"))],
  ["no public Builder or marketplace claim", !/SPS Builder|marketplace/i.test(sps)],
  ["RG-01 development listing", source.get("/games/").includes("RG-01") && source.get("/games/").includes("In Development")],
  ["legal and security notices and reporting route", source.get("/privacy/").includes("What SPS collects") && source.get("/terms/").includes("Private beta access") && source.get("/security/").includes("Report a vulnerability") && source.get("/contact/").includes('href="../security/"')],
];

const failed = checks.filter(([, passed]) => !passed).map(([name]) => name);
if (failed.length) {
  throw new Error(`Redon Games website check failed: ${[...failed, ...brokenLinks].join(", ")}`);
}

console.log(`Redon Games website check passed (${checks.length} checks across ${pages.length} pages).`);
