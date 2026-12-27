# REDON Games Website

The bilingual static website for REDON Games, an independent game studio building original game worlds and the tools behind them. The site introduces the studio, its games (Stop Animals! and Dig to the Core), and SPS, an independent AI development workspace in private beta.

## Pages

- `/` — one dive from the sky to the Earth's core, passing each game on the way to the studio
- `/games/` — every game and its status
- `/games/stop-animals/`, `/games/dig-to-the-core/` — one page per game
- `/games/stop-animals/animals/` — the animal guide: eight regions and their animals
- `/news/` — launches and updates
- `/support/` — help with progress, purchases, refunds, bugs and saved data
- `/press/` — facts, logos and pictures to download
- `/sps/` — SPS concepts, architecture, use cases, and private beta status
- `/download/` — stable distribution status and the installation-test preview
- `/studio/` — the studio's purpose and working principles
- `/parents/` — spending, chat, age ratings and saved data in the games, for parents and guardians
- `/contact/` — email routes for general questions, collaboration, private testing, and security reports
- `/privacy/`, `/terms/`, `/security/` — public product and security notices

The website uses static HTML, CSS, and JavaScript and is published through GitHub Pages. It does not store SPS accounts, workspace details, project files, or user data. English is the default language. Visitors whose device is set to Korea's time zone start in Korean; the EN/KO switch overrides that and is remembered in the browser. Text inside pictures is in English.

The site shows a cropped SPS Desktop development screenshot with Host settings. Keep the `/download/` status aligned with the [SPS Desktop release channel](https://github.com/Powerpunch777/SPS-Desktop-Releases/releases) and [installation-preview channel](https://github.com/Powerpunch777/SPS-Desktop-Preview/releases). The current stable download is paused; the preview is for installation and first-launch testing only.

## The dive

The home page draws one three.js scene behind its text. The camera falls through one place per section (`data-stage`): sky, pasture, shaft, core.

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

The animal names, grades and regions in the guide come from `zoo/src/Career.luau`, `EggRules.luau` and `English.luau` in the Stop Animals! repository, and the portraits are rendered from its models. Update the guide when those change. Mystery, Mythic and Primal animals stay unnamed, as in the game.

Only released games go on the site. Add a game when it is playable on Roblox, not before.

To add a game page, copy the layout of another one. Include the project description, approved media and features, development status, and relevant external links. Register the page in the shell generator, site checker, and sitemap before linking to it. When a game starts saving or showing new information about players, update `/privacy/#games` and `/parents/` with it.

## Local preview

```powershell
node .\scripts\sync-shell.mjs --check
node .\scripts\check-site.mjs
node .\scripts\preview-site.mjs
```

Open `http://127.0.0.1:4173`. Request `/_shutdown` to stop the preview server.

## Publishing

GitHub Pages deploys from `main` through `.github/workflows/deploy-pages.yml`. The configured custom domain is `redongames.com`. SPS sign-in and workspace access are handled inside the desktop app, not on this public website.
