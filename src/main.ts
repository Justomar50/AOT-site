import "./style.css";
import { loadArchiveIndex } from "./api/archive";
import { fetchAllCharacters, fetchImportantCharacters, getCharacterFaction } from "./api/character.api";
import type { Character } from "./types/character.types";
import { createCharacterCard } from "./components/character-card";
import { fetchTitans } from "./api/titans.api";
import type { Titan } from "./types/titan.types";
import { createTitansCard } from "./components/titan-card";
import { fetchEpisodes } from "./api/episode.api";
import type { Episode } from "./types/episode.types";
import { createEpisodeCard } from "./components/episode-card";

type View = "characters" | "titans" | "episodes" | "about";
const VIEWS: View[] = ["characters", "titans", "episodes", "about"];
type CharacterScope = "main" | "all";

const IMPORTANT_NAMES = [
  "Eren Jaeger", "Mikasa", "Armin", "Levi", "Erwin", "Jean", "Sasha",
  "Conny", "Reiner", "Annie", "Bertholdt Hoover", "Zeke",
  "Historia", "Hange", "Kenny", "Ymir", "Hitch", "Marlo", "Nile", "Dot Pyxis",
  "Marco", "Petra", "Floch", "Gabi", "Falco", "Porco", "Pieck", "Colt",
  "Magath", "Yelena", "Onyankopon",
];

const FACTION_FILTERS = ["All", "Scout Regiment", "Warriors", "Military Police"] as const;

const appElement = document.getElementById("app");
if (!appElement) throw new Error("App root element not found");

const logoUrl = `${import.meta.env.BASE_URL}aot-logo.png`;

appElement.innerHTML = `
  <header class="navbar">
    <div class="navbar-inner">
      <button type="button" class="navbar-brand" id="brand-btn" aria-label="Attack on Titan home">
        <img src="${logoUrl}" alt="Survey Corps Wings of Freedom" class="navbar-logo" />
        <span class="navbar-title">Attack on Titan</span>
      </button>

      <nav class="nav-links" aria-label="Primary">
        <span class="nav-indicator no-transition" id="nav-indicator" aria-hidden="true"></span>
        <button type="button" id="characters-btn">Characters</button>
        <button type="button" id="titans-btn">Titans</button>
        <button type="button" id="episodes-btn">Episodes</button>
        <button type="button" id="about-btn">About</button>
      </nav>

      <label class="navbar-search" id="navbar-search">
        <span class="sr-only">Search archive</span>
        <svg class="search-icon" viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.6" />
          <path d="m13.5 13.5 3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
        <input
          type="search"
          id="global-search"
          class="navbar-search-input"
          placeholder="Search archive..."
        />
        <kbd class="search-kbd" aria-hidden="true">/</kbd>
      </label>
    </div>
  </header>
  <main id="content-area"></main>
  <button type="button" id="scroll-top-btn" class="scroll-top-btn" aria-label="Back to top" title="Back to top">&uarr;</button>
`;

const contentArea = document.getElementById("content-area");
if (!contentArea) throw new Error("Content area not found");
const content: HTMLElement = contentArea;
const navbarSearch = document.getElementById("navbar-search");
const globalSearch = document.getElementById("global-search") as HTMLInputElement | null;
const navIndicator = document.getElementById("nav-indicator") as HTMLSpanElement | null;
const scrollTopBtn = document.getElementById("scroll-top-btn") as HTMLButtonElement | null;

let cachedMainCharacters: Character[] | null = null;
let cachedAllCharacters: Character[] | null = null;
let cachedTitans: Titan[] | null = null;
let cachedEpisodes: Episode[] | null = null;

let requestToken = 0;
let activeView: View = "characters";
let globalQuery = "";
let hasRenderedInitialView = false;

let characterScope: CharacterScope = "main";
let previousCharacterScope: CharacterScope | null = null;
let characterFaction = "All";
let activeSeason = "";

function syncSearchHasValue() {
  navbarSearch?.classList.toggle("has-value", Boolean(globalSearch?.value.trim()));
}

function playViewTransition() {
  content.classList.remove("view-enter");
  void content.offsetWidth;
  content.classList.add("view-enter");
}

function applyCardStagger(el: HTMLElement, index: number) {
  el.classList.add("card-enter");
  el.style.setProperty("--stagger", String(Math.min(index, 14)));
}

function showLoading() {
  content.innerHTML = `
    <div class="loading-container">
      <div class="spinner" role="status" aria-label="Loading"></div>
      <p class="loading-text">Loading...</p>
    </div>
  `;
}

function showError(message: string, onRetry: () => void) {
  content.innerHTML = `
    <div class="container">
      <div class="error-state" role="alert">
        <h2>Something went wrong</h2>
        <p>${message}</p>
        <button type="button" class="btn-primary retry-btn">Retry</button>
      </div>
    </div>
  `;
  content.querySelector(".retry-btn")?.addEventListener("click", onRetry);
}

function createEmptyState(
  message: string,
  onReset?: () => void,
  primaryAction?: { label: string; onClick: () => void },
): HTMLElement {
  const el = document.createElement("div");
  el.className = "empty-state";
  const p = document.createElement("p");
  p.textContent = message;
  el.appendChild(p);

  if (primaryAction || onReset) {
    const actions = document.createElement("div");
    actions.className = "empty-state-actions";

    if (primaryAction) {
      const primaryBtn = document.createElement("button");
      primaryBtn.type = "button";
      primaryBtn.className = "btn-primary";
      primaryBtn.textContent = primaryAction.label;
      primaryBtn.addEventListener("click", primaryAction.onClick);
      actions.appendChild(primaryBtn);
    }

    if (onReset) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-secondary";
      btn.textContent = "Reset filters";
      btn.addEventListener("click", onReset);
      actions.appendChild(btn);
    }

    el.appendChild(actions);
  }
  return el;
}

function characterMatchesQuery(character: Character, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const alias =
    typeof character.alias === "string"
      ? character.alias
      : Array.isArray(character.alias)
        ? character.alias.join(" ")
        : "";
  const haystack = [
    character.name,
    character.occupation ?? "",
    character.residence ?? "",
    getCharacterFaction(character),
    alias,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

/* ---------------- Characters ---------------- */

function renderCharactersUI(characters: Character[]) {
  const embersHtml = Array.from({ length: 10 }, () => `<span class="hero-ember"></span>`).join("");

  content.innerHTML = `
    <section class="hero-banner">
      <div class="hero-embers" aria-hidden="true">${embersHtml}</div>
      <div class="container hero-inner">
        <h1 class="hero-title">Attack on Titan</h1>
        <p class="hero-stats">201 Characters &middot; 9 Titans &middot; 88 Episodes</p>

        <div class="hero-controls">
          <div class="filter-chips" role="group" aria-label="Filter characters by faction">
            ${FACTION_FILTERS.map(
              (f) => `<button type="button" class="filter-chip" data-faction="${f}">${f}</button>`,
            ).join("")}
          </div>

          <div class="cast-toggle" role="group" aria-label="Character scope">
            <span class="cast-indicator no-transition" aria-hidden="true"></span>
            <button type="button" data-scope="main" class="${characterScope === "main" ? "active" : ""}">Main Cast</button>
            <button type="button" data-scope="all" class="${characterScope === "all" ? "active" : ""}">All 201</button>
          </div>
        </div>
      </div>
    </section>

    <section class="container section-content">
      <div class="results-bar">
        <p class="results-count" id="characters-count" aria-live="polite"></p>
      </div>
      <div id="characters-results"></div>
    </section>
  `;

  const castIndicator = content.querySelector<HTMLSpanElement>(".cast-indicator");
  const positionCastIndicator = (scope: CharacterScope, animate: boolean) => {
    const activeBtn = content.querySelector<HTMLButtonElement>(`[data-scope="${scope}"]`);
    if (!castIndicator || !activeBtn) return;
    if (!animate) castIndicator.classList.add("no-transition");
    castIndicator.style.width = `${activeBtn.offsetWidth}px`;
    castIndicator.style.height = `${activeBtn.offsetHeight}px`;
    castIndicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
    castIndicator.style.opacity = "1";
    if (!animate) {
      void castIndicator.offsetWidth;
      castIndicator.classList.remove("no-transition");
    }
  };

  if (previousCharacterScope && previousCharacterScope !== characterScope) {
    positionCastIndicator(previousCharacterScope, false);
    previousCharacterScope = null;
    requestAnimationFrame(() => positionCastIndicator(characterScope, true));
  } else {
    positionCastIndicator(characterScope, false);
  }

  const resultsEl = document.getElementById("characters-results");
  const countEl = document.getElementById("characters-count");
  if (!resultsEl || !countEl) return;

  const syncChipStates = () => {
    content.querySelectorAll<HTMLButtonElement>("[data-faction]").forEach((btn) => {
      const isActive = btn.dataset.faction === characterFaction;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  };

  const applyFilters = () => {
    syncChipStates();
    const filtered = characters.filter((character) => {
      if (!characterMatchesQuery(character, globalQuery)) return false;
      if (characterFaction !== "All") {
        const faction = getCharacterFaction(character).toLowerCase();
        const target = characterFaction.toLowerCase();
        const matchesFaction =
          target === "warriors"
            ? faction.includes("warrior") || faction.includes("marley")
            : faction.includes(target);
        if (!matchesFaction) return false;
      }
      return true;
    });

    const scopeText = characterScope === "main" ? "main cast" : "all characters";
    countEl.textContent = `Showing ${filtered.length} of ${characters.length} ${scopeText}`;

    resultsEl.innerHTML = "";
    if (filtered.length === 0) {
      const canSearchAll = characterScope === "main" && globalQuery.length > 0;
      resultsEl.appendChild(
        createEmptyState(
          canSearchAll
            ? `No matches for "${globalQuery}" in Main Cast.`
            : "No characters match the current filters.",
          () => {
            characterFaction = "All";
            globalQuery = "";
            if (globalSearch) globalSearch.value = "";
            syncSearchHasValue();
            applyFilters();
          },
          canSearchAll
            ? {
                label: "Search all 201 characters",
                onClick: () => {
                  previousCharacterScope = characterScope;
                  characterScope = "all";
                  renderCharactersView(++requestToken);
                },
              }
            : undefined,
        ),
      );
      return;
    }

    const grid = document.createElement("div");
    grid.className = "cards-grid";
    filtered.forEach((c, idx) => {
      const card = createCharacterCard(c);
      applyCardStagger(card, idx);
      grid.appendChild(card);
    });
    resultsEl.appendChild(grid);
  };

  content.querySelectorAll<HTMLButtonElement>("[data-faction]").forEach((btn) => {
    btn.addEventListener("click", () => {
      characterFaction = btn.dataset.faction ?? "All";
      applyFilters();
    });
  });

  content.querySelectorAll<HTMLButtonElement>("[data-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.scope as CharacterScope;
      if (next === characterScope) return;
      previousCharacterScope = characterScope;
      characterScope = next;
      renderCharactersView(++requestToken);
    });
  });

  applyFilters();
}

function renderCharactersView(token: number) {
  const cached = characterScope === "all" ? cachedAllCharacters : cachedMainCharacters;
  if (cached) {
    renderCharactersUI(cached);
    return;
  }

  showLoading();
  const loader =
    characterScope === "all" ? fetchAllCharacters() : fetchImportantCharacters(IMPORTANT_NAMES);

  loader
    .then((characters) => {
      if (token !== requestToken) return;
      if (characterScope === "all") cachedAllCharacters = characters;
      else cachedMainCharacters = characters;
      renderCharactersUI(characters);
    })
    .catch((error: unknown) => {
      if (token !== requestToken) return;
      showError(error instanceof Error ? error.message : "Could not load characters.", () =>
        renderCharactersView(++requestToken),
      );
    });
}

/* ---------------- Titans ---------------- */

function renderTitansUI(titans: Titan[]) {
  const q = globalQuery.toLowerCase();
  const filtered = !q
    ? titans
    : titans.filter((titan) => {
        const hay = [
          titan.name,
          titan.height ?? "",
          ...(titan.abilities ?? []),
          typeof titan.current_inheritor === "string" ? titan.current_inheritor : "",
          titan.allegiance ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });

  content.innerHTML = `
    <section class="container section-content">
      <div class="page-header">
        <div>
          <h1 class="page-title">The Nine Titans</h1>
          <p class="page-subtitle">Click any Titan to inspect its abilities and inheritors.</p>
        </div>
        <p class="results-count" aria-live="polite">${filtered.length} of ${titans.length} titans</p>
      </div>
      <div id="titans-results"></div>
    </section>
  `;

  const resultsEl = document.getElementById("titans-results");
  if (!resultsEl) return;

  if (filtered.length === 0) {
    resultsEl.appendChild(
      createEmptyState("No Titans match your search.", () => {
        globalQuery = "";
        if (globalSearch) globalSearch.value = "";
        renderTitansUI(titans);
      }),
    );
    return;
  }

  const grid = document.createElement("div");
  grid.className = "cards-grid";
  filtered.forEach((titan, idx) => {
    const card = createTitansCard(titan);
    applyCardStagger(card, idx);
    grid.appendChild(card);
  });
  resultsEl.appendChild(grid);
}

function renderTitansView(token: number) {
  if (cachedTitans) {
    renderTitansUI(cachedTitans);
    return;
  }
  showLoading();
  fetchTitans()
    .then((titans) => {
      if (token !== requestToken) return;
      cachedTitans = titans;
      renderTitansUI(titans);
    })
    .catch((error: unknown) => {
      if (token !== requestToken) return;
      showError(error instanceof Error ? error.message : "Could not load titans.", () =>
        renderTitansView(++requestToken),
      );
    });
}

/* ---------------- Episodes ---------------- */

function getSeasonLabel(episode: Episode): string {
  const match = episode.episode.match(/^S0?(\d+)/i);
  return match ? `Season ${Number(match[1])}` : "Specials";
}

function renderEpisodesUI(episodes: Episode[]) {
  const seasonGroups: Record<string, Episode[]> = {};
  episodes.forEach((ep) => {
    const label = getSeasonLabel(ep);
    (seasonGroups[label] ??= []).push(ep);
  });

  const seasonLabels = Object.keys(seasonGroups).sort((a, b) => {
    const na = Number(a.replace(/\D+/g, "")) || 99;
    const nb = Number(b.replace(/\D+/g, "")) || 99;
    return na - nb;
  });

  if (!activeSeason || !seasonGroups[activeSeason]) {
    activeSeason = seasonLabels[0] ?? "";
  }

  const q = globalQuery.toLowerCase();
  const filtered = q
    ? episodes.filter(
        (ep) => ep.name.toLowerCase().includes(q) || ep.episode.toLowerCase().includes(q),
      )
    : (seasonGroups[activeSeason] ?? []);

  content.innerHTML = `
    <section class="container section-content">
      <div class="page-header">
        <div>
          <h1 class="page-title">Episodes</h1>
          <p class="page-subtitle">All ${episodes.length} episodes across four seasons. Click any episode to inspect its cast and Titans.</p>
        </div>
        <p class="results-count" aria-live="polite">
          ${q ? `${filtered.length} matching episode${filtered.length === 1 ? "" : "s"}` : `${filtered.length} episodes in ${activeSeason}`}
        </p>
      </div>

      <div class="season-tabs" role="group" aria-label="Seasons">
        ${seasonLabels
          .map(
            (label) =>
              `<button type="button" class="filter-chip ${!q && label === activeSeason ? "active" : ""}" data-season="${label}">${label}</button>`,
          )
          .join("")}
      </div>

      <div class="episodes-grid" id="episodes-list"></div>
    </section>
  `;

  content.querySelectorAll<HTMLButtonElement>("[data-season]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSeason = btn.dataset.season ?? activeSeason;
      globalQuery = "";
      if (globalSearch) globalSearch.value = "";
      renderEpisodesUI(episodes);
    });
  });

  const list = document.getElementById("episodes-list");
  if (!list) return;

  if (filtered.length === 0) {
    list.appendChild(
      createEmptyState("No episodes match your search.", () => {
        globalQuery = "";
        if (globalSearch) globalSearch.value = "";
        renderEpisodesUI(episodes);
      }),
    );
    return;
  }

  filtered.forEach((episode, idx) => {
    const row = createEpisodeCard(episode);
    applyCardStagger(row, idx);
    list.appendChild(row);
  });
}

function renderEpisodesView(token: number) {
  if (cachedEpisodes) {
    renderEpisodesUI(cachedEpisodes);
    return;
  }
  showLoading();
  fetchEpisodes()
    .then((episodes) => {
      if (token !== requestToken) return;
      cachedEpisodes = episodes;
      renderEpisodesUI(episodes);
    })
    .catch((error: unknown) => {
      if (token !== requestToken) return;
      showError(error instanceof Error ? error.message : "Could not load episodes.", () =>
        renderEpisodesView(++requestToken),
      );
    });
}

/* ---------------- About ---------------- */

function renderAboutView() {
  content.innerHTML = `
    <section class="container section-content">
      <div class="about-container">
        <div class="about-section about-hero">
          <h1 class="page-title">About Attack on Titan</h1>
          <p class="about-lead">
            <em>Attack on Titan</em> (<em>Shingeki no Kyojin</em>) is an acclaimed anime series adapted from
            Hajime Isayama's manga. Set in a world where humanity lives behind towering walls to survive
            man-eating Titans, the story follows Eren Jaeger and the Scout Regiment as they fight for freedom
            and uncover the mysteries beyond the walls.
          </p>

          <div class="about-stats-grid" role="group" aria-label="Archive highlights">
            <button type="button" class="about-stat-card" data-nav-view="characters">
              <span class="about-stat-num">201</span>
              <span class="about-stat-label">Characters</span>
              <span class="about-stat-arrow" aria-hidden="true">&rarr;</span>
            </button>
            <button type="button" class="about-stat-card" data-nav-view="titans">
              <span class="about-stat-num">9</span>
              <span class="about-stat-label">Titans</span>
              <span class="about-stat-arrow" aria-hidden="true">&rarr;</span>
            </button>
            <button type="button" class="about-stat-card" data-nav-view="episodes">
              <span class="about-stat-num">88</span>
              <span class="about-stat-label">Episodes</span>
              <span class="about-stat-arrow" aria-hidden="true">&rarr;</span>
            </button>
            <button type="button" class="about-stat-card" data-nav-view="episodes">
              <span class="about-stat-num">4</span>
              <span class="about-stat-label">Seasons</span>
              <span class="about-stat-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>

        <div class="about-section">
          <div class="about-section-head">
            <h2>Seasons</h2>
            <span class="about-section-hint">Select a season to browse its episodes</span>
          </div>
          <div class="seasons-grid">
            <button type="button" class="season-card" data-jump-season="Season 1">
              <div class="season-card-top">
                <h3>Season 1</h3>
                <span class="season-card-arrow" aria-hidden="true">&rsaquo;</span>
              </div>
              <p>2013 &middot; 25 Episodes</p>
              <span class="season-studio">Wit Studio</span>
            </button>
            <button type="button" class="season-card" data-jump-season="Season 2">
              <div class="season-card-top">
                <h3>Season 2</h3>
                <span class="season-card-arrow" aria-hidden="true">&rsaquo;</span>
              </div>
              <p>2017 &middot; 12 Episodes</p>
              <span class="season-studio">Wit Studio</span>
            </button>
            <button type="button" class="season-card" data-jump-season="Season 3">
              <div class="season-card-top">
                <h3>Season 3</h3>
                <span class="season-card-arrow" aria-hidden="true">&rsaquo;</span>
              </div>
              <p>2018&ndash;2019 &middot; 22 Episodes</p>
              <span class="season-studio">Wit Studio</span>
            </button>
            <button type="button" class="season-card" data-jump-season="Season 4">
              <div class="season-card-top">
                <h3>Season 4</h3>
                <span class="season-card-arrow" aria-hidden="true">&rsaquo;</span>
              </div>
              <p>2020&ndash;2023 &middot; 29 Episodes</p>
              <span class="season-studio">MAPPA</span>
            </button>
          </div>
        </div>

        <div class="about-section">
          <h2>About This Project</h2>
          <p>
            A personal frontend archive built from scratch with <strong>Vanilla TypeScript</strong>,
            <strong>Vite</strong>, and pure CSS &mdash; zero frameworks involved. Designed around a clean,
            spoiler-free browsing experience with cross-linked character dossiers, Titan inheritor trees,
            episode cast breakdowns, and instant filtering.
          </p>
          <div class="tech-pills" aria-label="Technologies used">
            <span class="tech-pill">TypeScript</span>
            <span class="tech-pill">Vite</span>
            <span class="tech-pill">HTML5 &amp; CSS3</span>
            <span class="tech-pill">Zero Frameworks</span>
          </div>
          <div class="about-actions">
            <a href="https://github.com/Justomar50/AOT-site" target="_blank" rel="noopener noreferrer" class="btn-primary">
              View on GitHub
            </a>
            <a href="https://github.com/Justomar50" target="_blank" rel="noopener noreferrer" class="btn-secondary">
              @Justomar50
            </a>
          </div>
        </div>

        <div class="about-section">
          <h2>Credits &amp; Attribution</h2>
          <div class="credits-grid">
            <div class="credit-card">
              <h3>Built By</h3>
              <p>
                Designed and developed by <strong>Omar</strong>
                (<a href="https://github.com/Justomar50" target="_blank" rel="noopener noreferrer">@Justomar50</a>).
              </p>
            </div>
            <div class="credit-card">
              <h3>Original Creators</h3>
              <p>
                <strong>Hajime Isayama</strong> (Manga), <strong>Kodansha</strong> (Publisher),
                and <strong>Wit Studio</strong> &amp; <strong>MAPPA</strong> (Anime Adaptation).
              </p>
            </div>
            <div class="credit-card">
              <h3>Data &amp; Media</h3>
              <p>
                Structured dataset from the community
                <a href="https://github.com/ZachMcM/attack-on-titan-api" target="_blank" rel="noopener noreferrer">Attack on Titan API</a>
                (ZachMcM), with imagery sourced via the Attack on Titan Wiki (Fandom).
              </p>
            </div>
            <div class="credit-card">
              <h3>Typography &amp; Tooling</h3>
              <p>
                Display and body fonts via <strong>Google Fonts</strong> (Cinzel &amp; Inter),
                bundled with <strong>Vite</strong> and <strong>TypeScript</strong>.
              </p>
            </div>
          </div>
        </div>

        <div class="copyright-notice">
          <h3>Copyright Notice</h3>
          <p>
            All characters, images, and story elements related to Attack on Titan are the property
            of Hajime Isayama, Kodansha, Wit Studio, and MAPPA. This is a non-commercial fan project
            created for educational purposes.
          </p>
        </div>
      </div>
    </section>
  `;

  content.querySelectorAll<HTMLButtonElement>("[data-nav-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.navView as View | undefined;
      if (target && VIEWS.includes(target)) goTo(target);
    });
  });

  content.querySelectorAll<HTMLButtonElement>("[data-jump-season]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const season = btn.dataset.jumpSeason;
      if (season) activeSeason = season;
      globalQuery = "";
      if (globalSearch) globalSearch.value = "";
      goTo("episodes");
    });
  });
}

/* ---------------- Routing, Nav Indicator & Search ---------------- */

const viewButtons: Record<View, HTMLButtonElement | null> = {
  characters: document.getElementById("characters-btn") as HTMLButtonElement | null,
  titans: document.getElementById("titans-btn") as HTMLButtonElement | null,
  episodes: document.getElementById("episodes-btn") as HTMLButtonElement | null,
  about: document.getElementById("about-btn") as HTMLButtonElement | null,
};

function syncNavIndicator(animate: boolean) {
  const btn = viewButtons[activeView];
  if (!navIndicator || !btn) return;

  if (!animate) navIndicator.classList.add("no-transition");
  navIndicator.style.width = `${btn.offsetWidth}px`;
  navIndicator.style.height = `${btn.offsetHeight}px`;
  navIndicator.style.transform = `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`;
  navIndicator.style.opacity = "1";

  if (!animate) {
    void navIndicator.offsetWidth;
    navIndicator.classList.remove("no-transition");
  }
}

function setActiveNav(view: View, animate: boolean) {
  (Object.entries(viewButtons) as Array<[View, HTMLButtonElement | null]>).forEach(([key, btn]) => {
    const isActive = key === view;
    btn?.classList.toggle("active", isActive);
    if (isActive) btn?.setAttribute("aria-current", "page");
    else btn?.removeAttribute("aria-current");
  });
  syncNavIndicator(animate);
}

function navigate(view: View) {
  const isSwitch = hasRenderedInitialView && activeView !== view;
  activeView = view;
  const token = ++requestToken;
  setActiveNav(view, hasRenderedInitialView);

  if (view === "characters") renderCharactersView(token);
  else if (view === "titans") renderTitansView(token);
  else if (view === "episodes") renderEpisodesView(token);
  else renderAboutView();

  playViewTransition();
  if (isSwitch && window.scrollY > 80) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  hasRenderedInitialView = true;
}

function viewFromHash(): View {
  const hash = window.location.hash.replace(/^#/, "").toLowerCase();
  return VIEWS.includes(hash as View) ? (hash as View) : "characters";
}

function goTo(view: View) {
  const targetHash = `#${view}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  } else if (activeView !== view) {
    navigate(view);
  }
}

viewButtons.characters?.addEventListener("click", () => goTo("characters"));
viewButtons.titans?.addEventListener("click", () => goTo("titans"));
viewButtons.episodes?.addEventListener("click", () => goTo("episodes"));
viewButtons.about?.addEventListener("click", () => goTo("about"));
document.getElementById("brand-btn")?.addEventListener("click", () => goTo("characters"));

globalSearch?.addEventListener("input", () => {
  globalQuery = globalSearch.value.trim();
  syncSearchHasValue();
  if (activeView === "about" && globalQuery) {
    goTo("characters");
    return;
  }
  if (activeView === "characters" && (characterScope === "all" ? cachedAllCharacters : cachedMainCharacters)) {
    renderCharactersUI((characterScope === "all" ? cachedAllCharacters : cachedMainCharacters)!);
  } else if (activeView === "titans" && cachedTitans) {
    renderTitansUI(cachedTitans);
  } else if (activeView === "episodes" && cachedEpisodes) {
    renderEpisodesUI(cachedEpisodes);
  }
});

content.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return;
  const card = (event.target as HTMLElement | null)?.closest<HTMLElement>(".archive-card");
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  card.style.setProperty("--my", `${event.clientY - rect.top}px`);
});

window.addEventListener("resize", () => syncNavIndicator(false));
document.fonts?.ready.then(() => syncNavIndicator(false));

window.addEventListener(
  "scroll",
  () => {
    scrollTopBtn?.classList.toggle("visible", window.scrollY > 450);
  },
  { passive: true },
);

scrollTopBtn?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
  if (document.querySelector(".detail-modal-overlay")) return;
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  ) {
    return;
  }
  event.preventDefault();
  globalSearch?.focus();
  globalSearch?.select();
});

window.addEventListener("hashchange", () => navigate(viewFromHash()));
navigate(viewFromHash());
void loadArchiveIndex().catch(() => {});
