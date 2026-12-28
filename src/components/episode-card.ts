import type { Episode } from "../types/episode.types";
import { attachImageFallbacks, escapeHtml } from "./image";
import { openEpisodeDetail } from "./modals";

export function createEpisodeCard(episode: Episode): HTMLElement {
  const element = document.createElement("div");
  element.className = "episode-row";
  element.tabIndex = 0;
  element.setAttribute("role", "button");
  element.setAttribute("aria-haspopup", "dialog");
  element.setAttribute(
    "aria-label",
    `Episode ${episode.episode}: ${episode.name}. Open episode details.`,
  );

  element.innerHTML = `
    <div class="episode-thumb-wrap">
      <img src="${escapeHtml(episode.img)}" class="episode-thumbnail" alt="${escapeHtml(`Thumbnail for episode ${episode.episode}: ${episode.name}`)}" loading="lazy" referrerpolicy="no-referrer" data-fallback />
    </div>
    <div class="episode-info">
      <span class="episode-code">${escapeHtml(episode.episode)}</span>
      <h4>${escapeHtml(episode.name)}</h4>
    </div>
    <span class="episode-chevron" aria-hidden="true">&rsaquo;</span>
  `;
  attachImageFallbacks(element);

  element.addEventListener("click", () => {
    void openEpisodeDetail(episode, { trigger: element });
  });
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void openEpisodeDetail(episode, { trigger: element });
    }
  });

  return element;
}
