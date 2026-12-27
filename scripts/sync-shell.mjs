import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const routes = [
  "", "games", "games/dig-to-the-core", "games/stop-animals", "games/stop-animals/animals",
  "news", "studio", "support", "press", "parents", "contact", "sps", "download", "privacy", "terms", "security",
];
const community = "https://www.roblox.com/communities/584250858/REDONGAMES";
const github = "https://github.com/Powerpunch777/SPS";
const games = [
  ["stop-animals", "Stop Animals!", "동물을 세우세요!", "On Roblox now", "지금 Roblox에서", "https://www.roblox.com/games/84405744131467/Stop-Animals"],
  ["dig-to-the-core", "Dig to the Core", "Dig to the Core", "On Roblox now", "지금 Roblox에서", "https://www.roblox.com/games/101836088541822/Dig-to-the-Core"],
];
const navigation = [
  ["news", "News", "소식"],
  ["studio", "Studio", "스튜디오"],
  ["support", "Support", "고객지원"],
];
const policies = [
  ["privacy", "Privacy", "개인정보"],
  ["terms", "Terms", "이용 조건"],
  ["security", "Security", "보안"],
];

const text = (en, ko) => `data-en="${en}" data-ko="${ko}">${en}`;

function current(route, activeRoute) {
  if (route === activeRoute) return ' aria-current="page"';
  return activeRoute.startsWith(`${route}/`) ? ' aria-current="location"' : "";
}

const link = (base, activeRoute) => ([route, en, ko]) => `<a href="${base}${route}/"${current(route, activeRoute)} ${text(en, ko)}</a>`;
const external = (href, en, ko) => `<a href="${href}" target="_blank" rel="noopener" ${text(en, ko)}</a>`;

// On a game's own pages the button opens that game; elsewhere it leads to both.
function playButton(base, route) {
  const game = games.find(([slug]) => route.startsWith(`games/${slug}`));
  const target = game ? `href="${game[5]}" target="_blank" rel="noopener"` : `href="${base}games/"`;
  return `<a class="button button-primary button-small header-play" ${target} ${text("Play free", "무료로 플레이")}</a>`;
}

function brand(base) {
  return `<a class="brand" href="${base}" aria-label="REDON Games home" data-label-ko="REDON Games 홈">
          <img src="${base}assets/emblem.svg" alt="" width="74" height="22" />
          <span>REDON GAMES</span>
        </a>`;
}

function languages() {
  return `<div class="language-switch" role="group" aria-label="Language selection" data-label-ko="언어 선택">
            <button type="button" class="language-button" data-language="en" lang="en" aria-label="English" aria-pressed="true">EN</button>
            <button type="button" class="language-button" data-language="ko" lang="ko" aria-label="한국어" aria-pressed="false">KO</button>
          </div>`;
}

function header(base, route) {
  return `    <a class="skip-link" href="#main" data-en="Skip to content" data-ko="본문으로 건너뛰기">Skip to content</a>
    <header class="site-header">
      <div class="header-inner page-width">
        ${brand(base)}
        <nav id="mobile-navigation" class="primary-nav" aria-label="Main navigation" data-label-ko="주 메뉴">
          <div class="nav-games">
            <a href="${base}games/"${current("games", route)}><span ${text("Games", "게임")}</span><svg viewBox="0 0 12 8" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M1 1.5l5 5 5-5"/></svg></a>
            <div class="nav-panel">
              ${games.map(([slug, en, ko, statusEn, statusKo]) => `<a href="${base}games/${slug}/"${current(`games/${slug}`, route)}><img src="${base}assets/thumb-${slug}.webp" alt="" width="184" height="120" loading="lazy" /><span><span ${text(en, ko)}</span><small ${text(statusEn, statusKo)}</small></span></a>`).join("\n              ")}
            </div>
          </div>
          ${navigation.map(link(base, route)).join("\n          ")}
        </nav>
        <div class="header-actions">
          ${languages()}
          ${playButton(base, route)}
          <button class="menu-button" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-navigation">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
    </header>`;
}

function footer(base, route) {
  const list = (en, ko, items) => `<div>
          <h2 ${text(en, ko)}</h2>
          <ul>
            ${items.map((item) => `<li>${item}</li>`).join("\n            ")}
          </ul>
        </div>`;
  const to = link(base, route);
  return `    <footer class="site-footer">
      <nav class="footer-map page-width" aria-label="Site links" data-label-ko="사이트 링크">
        ${brand(base)}
        ${list("Games", "게임", [...games.map(([slug, en, ko]) => to([`games/${slug}`, en, ko])), to(["games/stop-animals/animals", "Animal guide", "동물 도감"])])}
        ${list("Studio", "스튜디오", [to(["studio", "About", "소개"]), to(["news", "News", "소식"]), to(["press", "Press kit", "보도자료"]), to(["contact", "Contact", "문의"])])}
        ${list("Help", "도움말", [to(["support", "Support", "고객지원"]), to(["parents", "Parents", "보호자 안내"]), external(community, "Roblox community", "Roblox 커뮤니티")])}
        ${list("Technology", "기술", [to(["sps", "SPS", "SPS"]), to(["download", "SPS download", "SPS 다운로드"]), external(github, "SPS on GitHub", "GitHub의 SPS")])}
      </nav>
      <div class="footer-bottom page-width">
        <span>© 2026 REDON Games</span>
        <nav class="footer-legal" aria-label="Legal links" data-label-ko="정책 및 보안">
          ${policies.map(to).join("\n          ")}
        </nav>
        ${languages()}
        <a class="text-link" href="#top" ${text("Back to the sky ↑", "하늘로 돌아가기 ↑")}</a>
      </div>
      <span class="footer-emblem" aria-hidden="true"></span>
    </footer>
    <script src="${base}scripts/site.js" defer></script>${route ? "" : `
    <script type="module" src="${base}scripts/world.js"></script>`}`;
}

for (const route of routes) {
  const file = new URL(route ? `${route}/index.html` : "index.html", root);
  const source = (await readFile(file, "utf8")).replace(/\r\n/g, "\n");
  const start = source.indexOf("    <main");
  const end = source.indexOf("</main>", start) + "</main>".length;
  if (start < 0 || !source.slice(start, end).endsWith("</main>")) throw new Error(`Missing main landmark in ${file.pathname}`);

  const base = route ? "../".repeat(route.split("/").length) : "./";
  const body = source.slice(0, source.indexOf("\n", source.indexOf("<body"))).trimEnd();
  const next = `${body}\n${header(base, route)}\n\n${source.slice(start, end)}\n\n${footer(base, route)}\n  </body>\n</html>\n`;
  if (next === source) continue;
  if (process.argv.includes("--check")) throw new Error(`Shared navigation is out of date in ${file.pathname}. Run node scripts/sync-shell.mjs.`);
  await writeFile(file, next);
}
