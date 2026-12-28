import type { Titan } from "../types/titan.types";
import { attachImageFallbacks, escapeHtml, formatValue } from "./image";
import { openTitanDetail } from "./modals";

export function createTitansCard(titan: Titan): HTMLElement {
  const element = document.createElement("article");
  element.className = "archive-card";
  element.tabIndex = 0;
  element.setAttribute("role", "button");
  element.setAttribute("aria-haspopup", "dialog");
  element.setAttribute("aria-label", `${titan.name}. Open Titan details.`);

  const height = formatValue(titan.height) || "Unknown";
  const allegiance = formatValue(titan.allegiance) || "Nine Titans";

  element.innerHTML = `
    <div class="archive-card-media">
      <img
        src="${escapeHtml(titan.img)}"
        alt="${escapeHtml(titan.name)}"
        loading="lazy"
        referrerpolicy="no-referrer"
        data-fallback
      />
    </div>
    <div class="archive-card-footer">
      <div class="archive-card-info">
        <h3 class="archive-card-name">${escapeHtml(titan.name)}</h3>
        <span class="archive-card-sub">${escapeHtml(allegiance)}</span>
      </div>
      <span class="status-pill status-pill--gold">${escapeHtml(height)}</span>
    </div>
  `;
  attachImageFallbacks(element);

  element.addEventListener("click", () => {
    void openTitanDetail(titan, { trigger: element });
  });
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void openTitanDetail(titan, { trigger: element });
    }
  });

  return element;
}
