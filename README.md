# REDON Games Website

The bilingual static website for REDON Games, an independent game studio building original game worlds and the tools behind them. The site introduces the studio, its games (Dig to the Core, Stop Animals!, Storm Passage and RG-01), and SPS, an independent AI development workspace in private beta.

## Pages

- `/` — one dive from the sky to the Earth's core, passing each game on the way to SPS
- `/games/` — every game and its status
- `/games/dig-to-the-core/`, `/games/stop-animals/`, `/games/storm-passage/` — one page per game
- `/sps/` — SPS concepts, architecture, use cases, and private beta status
- `/download/` — stable distribution status and the installation-test preview
- `/studio/` — the studio's purpose and working principles
- `/contact/` — email routes for general questions, collaboration, private testing, and security reports
- `/privacy/`, `/terms/`, `/security/` — public product and security notices

The website uses static HTML, CSS, and JavaScript and is published through GitHub Pages. It does not store SPS accounts, workspace details, project files, or user data. English is the default language; the EN/KO switch keeps the current route and saves the visitor's preference when browser storage is available.

The site shows a cropped SPS Desktop development screenshot with Host settings. Keep the `/download/` status aligned with the [SPS Desktop release channel](https://github.com/Powerpunch777/SPS-Desktop-Releases/releases) and [installation-preview channel](https://github.com/Powerpunch777/SPS-Desktop-Preview/releases). The current stable download is paused; the preview is for installation and first-launch testing only.

## The dive

The home page draws one three.js scene behind its text. The camera falls through one place per section (`data-stage`): sky, pasture, storm, shaft, core.

- `src/world/main.js` — camera, colours and light for each place (`STAGES`), page position, drawing loop
- `src/world/sky.js`, `places.js`, `kit.js` — emblem and clouds, the places, shared helpers
- `src/emblem.mjs` — the logo's outline, used by the scene and the SVG files
- `assets/world/*.glb` — models taken from the games' own art and compressed for the web

Run `npm install` once, then `npm run build` after changing anything in `src/`. Commit the built `scripts/world.js`, `assets/emblem.svg` and `assets/icon.svg`; the server builds nothing.

Without WebGL or JavaScript the page shows still pictures. With reduced motion turned on, the scene moves only when the visitor scrolls. After changing the look of a place, redraw the stills, thumbnails and share image from the running scene. This needs Google Chrome and the preview server:

```powershell
npm install --no-save puppeteer-core sharp
node .\src\stills.mjs
```

The fonts in `assets/fonts/` (Archivo and Paperlogy) are used under the SIL Open Font License; the licence texts sit beside them.

## Editing pages

Each route is a static HTML page. Keep the English text and its Korean counterpart together in the page body with paired `data-en` and `data-ko` attributes. Base styles and design tokens live in `styles.css`, with layouts in `styles/pages.css`.

Update the shared navigation in `scripts/sync-shell.mjs` and run `node scripts/sync-shell.mjs` to regenerate the headers and footers. The site serves the committed HTML directly, including when JavaScript is disabled.

When RG-01 has approved public content for a detail page, copy the layout of another game page to `/games/rg-01/`. Include the project description, approved media and features, development status, and relevant external links. Register the page in the shell generator, site checker, and sitemap before linking the project card to it.

## Local preview

```powershell
node .\scripts\sync-shell.mjs --check
node .\scripts\check-site.mjs
node .\scripts\preview-site.mjs
```

Open `http://127.0.0.1:4173`. Request `/_shutdown` to stop the preview server.

## Publishing

GitHub Pages deploys from `main` through `.github/workflows/deploy-pages.yml`. The configured custom domain is `redongames.com`. SPS sign-in and workspace access are handled inside the desktop app, not on this public website.
