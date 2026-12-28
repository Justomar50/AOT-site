import { getCharacterFaction } from "../api/character.api";
import type { Character } from "../types/character.types";
import erenImage from "../assets/eren.jfif";
import { attachImageFallbacks, escapeHtml, formatValue, PLACEHOLDER_IMAGE } from "./image";
import { openCharacterDetail } from "./modals";

function firstGroupName(character: Character): string {
  const first = character.groups?.[0];
  return first ? formatValue(first.name) : "";
}

export function characterImageSource(character: Character): string {
  const customImages: Record<string, string> = { "Eren Jaeger": erenImage };
  const custom = customImages[character.name];
  if (custom) return custom;
  const img = typeof character.img === "string" ? character.img.trim() : "";
  return img || PLACEHOLDER_IMAGE;
}

export function createCharacterCard(character: Character): HTMLElement {
  const element = document.createElement("article");
  element.className = "archive-card";
  element.tabIndex = 0;
  element.setAttribute("role", "button");
  element.setAttribute("aria-haspopup", "dialog");
  element.setAttribute("aria-label", `${character.name}. Open character details.`);

  const imageSource = characterImageSource(character);
  const subtitleText =
    firstGroupName(character) ||
    formatValue(getCharacterFaction(character)) ||
    formatValue(character.occupation) ||
    formatValue(character.residence) ||
    "Paradis";

  element.innerHTML = `
    <div class="archive-card-media">
      <img
        src="${escapeHtml(imageSource)}"
        alt="${escapeHtml(character.name)}"
        loading="lazy"
        referrerpolicy="no-referrer"
        data-fallback
      />
    </div>
    <div class="archive-card-footer">
      <div class="archive-card-info">
        <h3 class="archive-card-name">${escapeHtml(character.name)}</h3>
        <span class="archive-card-sub">${escapeHtml(subtitleText)}</span>
      </div>
    </div>
  `;
  attachImageFallbacks(element);

  element.addEventListener("click", () => {
    void openCharacterDetail(character, { trigger: element });
  });
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void openCharacterDetail(character, { trigger: element });
    }
  });

  return element;
}
