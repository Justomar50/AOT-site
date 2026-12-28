# Attack on Titan Site
![attack on titan ](docs/aot.png)

A personal frontend project built with **Vanilla TypeScript + Vite** to explore core web fundamentals: modular DOM architecture, cross-referenced data modeling, TypeScript typing, and responsive CSS with smooth micro-animations — no frameworks involved.

Browse characters, the Nine Titans, and all 88 episodes from the Attack on Titan anime in a dark, atmospheric, spoiler-free archive.

## Features

- **Characters** — switch between Main Cast and All 201 characters, filter by regiment/faction, and search instantaneously without death spoilers
- **The Nine Titans** — inspect height, allegiance, abilities, and clickable current & former inheritors
- **Episodes** — all 88 episodes grouped across four seasons, with clickable detail modals showing featured Titans and appearing characters
- **Connected Dossier Modals** — uncropped portrait sidebar with key stats, resolved clickable family relatives, Titan form links, first appearance links, and a `← Back` navigation history stack
- **Polished UX & Micro-Animations** — sliding navbar active indicator, smooth view and modal transitions, subtle staggered card reveals, `/` quick-search shortcut, and full keyboard accessibility

## Tech Stack

- [Vite](https://vitejs.dev/) — dev server & build tool
- TypeScript (strict mode, no framework)
- Plain HTML & CSS (custom properties, responsive grid, reduced-motion support)
- [Attack on Titan API dataset](https://github.com/ZachMcM/attack-on-titan-api) — community-maintained character, Titan, and episode data

## Project Structure

```
public/
└── data/                       # Static JSON datasets (characters, titans, episodes)
src/
├── main.ts                     # Entry point, routing, filtering, and view rendering
├── types/                      # TypeScript interfaces per data model
├── api/                        # Cached data loaders & cross-reference archive index
├── components/                 # Card builders, dossier modal, and unified modal openers
├── assets/                     # Custom portraits & assets
└── style.css                   # Theme tokens, layout, responsive rules & animations
```

## Running the Project

1. Clone the repository
2. Install dependencies: `npm install`
3. Run development server: `npm run dev`
4. Open `http://localhost:5173` in your browser

## Data Source & Credits

- **Built by:** Omar ([@Justomar50](https://github.com/Justomar50))
- **Dataset:** Sourced from the community-maintained [Attack on Titan API](https://github.com/ZachMcM/attack-on-titan-api) dataset (ZachMcM), with imagery referenced from the Attack on Titan Wiki (Fandom).

## Disclaimer

This is a **non-commercial, fan-made educational project**. All characters, images,
names, and story elements related to Attack on Titan are the property of
**Hajime Isayama** and **Kodansha** (original manga), and **Wit Studio / MAPPA**
(anime adaptation). No copyright infringement is intended, and no revenue is
generated from this project.

The source code in this repository is licensed under the MIT License (see [LICENSE](./LICENSE)).
This license covers the code only — not the Attack on Titan characters, artwork, or story content.

## Live Demo

Check out the live site on GitHub Pages: https://justomar50.github.io/AOT-site/
