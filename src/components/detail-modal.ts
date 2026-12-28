import { attachImageFallbacks, escapeHtml, formatValue } from "./image";

export interface DetailStat {
  label: string;
  value: string;
}

export interface DetailTag {
  label: string;
  onClick?: () => void;
  variant?: "gold" | "crimson" | "muted";
}

export interface DetailGroup {
  heading?: string;
  tags: DetailTag[];
}

export interface DetailLink {
  label: string;
  onClick: () => void;
}

export interface DetailField {
  label: string;
  value?: unknown;
  links?: DetailLink[];
  tags?: DetailTag[];
  groups?: DetailGroup[];
  fullWidth?: boolean;
}

export interface DetailModalOptions {
  title: string;
  subtitle?: string;
  status?: string;
  statusVariant?: "alive" | "deceased" | "unknown" | "gold";
  imageSrc?: string;
  imageAlt: string;
  mediaAspect?: "square" | "video";
  sidebarStats?: DetailStat[];
  fields: DetailField[];
  trigger?: HTMLElement | null;
}

let activeOverlay: HTMLElement | null = null;
let activeTrigger: HTMLElement | null = null;
let prevBodyOverflow = "";
let currentOptions: DetailModalOptions | null = null;
let closeTimer: number | null = null;
let isClosing = false;
const historyStack: DetailModalOptions[] = [];

function statusPillClass(
  status: string,
  variant?: DetailModalOptions["statusVariant"],
): string {
  if (variant === "alive") return "status-pill--alive";
  if (variant === "deceased") return "status-pill--deceased";
  if (variant === "gold") return "status-pill--gold";
  if (variant === "unknown") return "status-pill--unknown";

  const s = status.trim().toLowerCase();
  if (s === "alive") return "status-pill--alive";
  if (s === "deceased" || s === "dead") return "status-pill--deceased";
  return "status-pill--unknown";
}

function renderTag(tag: DetailTag, clickHandlers: Array<() => void>): string {
  const label = tag.label.trim();
  if (!label) return "";

  if (tag.onClick) {
    const idx = clickHandlers.push(tag.onClick) - 1;
    const variantClass =
      tag.variant === "crimson" ? " detail-chip--crimson" : "";
    return `<button type="button" class="detail-chip${variantClass}" data-chip-idx="${idx}">${escapeHtml(label)}</button>`;
  }

  return `<span class="detail-tag detail-tag--muted">${escapeHtml(label)}</span>`;
}

function finalizeClose(restoreFocus: boolean): void {
  if (closeTimer !== null) {
    window.clearTimeout(closeTimer);
    closeTimer = null;
  }
  activeOverlay?.remove();
  activeOverlay = null;
  currentOptions = null;
  historyStack.length = 0;
  isClosing = false;
  document.body.style.overflow = prevBodyOverflow;
  document.removeEventListener("keydown", onKeyDown);
  if (restoreFocus) activeTrigger?.focus();
  activeTrigger = null;
}

function closeModal(): void {
  if (!activeOverlay || isClosing) return;
  isClosing = true;
  document.removeEventListener("keydown", onKeyDown);
  activeOverlay.classList.add("detail-modal-overlay--closing");
  closeTimer = window.setTimeout(() => {
    finalizeClose(true);
  }, 160);
}

function goBack(): void {
  const previous = historyStack.pop();
  if (!previous) return;
  currentOptions = previous;
  renderCurrentModal("swap");
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    closeModal();
    return;
  }
  if (event.altKey && event.key === "ArrowLeft" && historyStack.length > 0) {
    event.preventDefault();
    goBack();
  }
}

function renderCurrentModal(mode: "open" | "swap"): void {
  if (!activeOverlay || !currentOptions) return;
  const options = currentOptions;

  const clickHandlers: Array<() => void> = [];
  const rowsHtml = options.fields
    .map((field) => {
      const groups = (field.groups ?? [])
        .map((group) => ({
          heading: group.heading?.trim(),
          tags: group.tags.filter((tag) => tag.label.trim().length > 0),
        }))
        .filter((group) => group.tags.length > 0);

      if (groups.length > 0) {
        const groupsHtml = groups
          .map((group) => {
            const tagsHtml = group.tags
              .map((tag) => renderTag(tag, clickHandlers))
              .join("");
            return `
              <div class="detail-group">
                ${group.heading ? `<span class="detail-group-heading">${escapeHtml(group.heading)}</span>` : ""}
                <div class="detail-chips">${tagsHtml}</div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="detail-row detail-row--full">
            <dt>${escapeHtml(field.label)}</dt>
            <dd class="detail-groups">${groupsHtml}</dd>
          </div>
        `;
      }

      const tags: DetailTag[] = [
        ...(field.tags ?? []),
        ...(field.links ?? []).map((link) => ({
          label: link.label,
          onClick: link.onClick,
          variant: "gold" as const,
        })),
      ].filter((tag) => tag.label.trim().length > 0);

      if (tags.length > 0) {
        const tagsHtml = tags
          .map((tag) => renderTag(tag, clickHandlers))
          .join("");
        return `
          <div class="detail-row ${field.fullWidth ? "detail-row--full" : ""}">
            <dt>${escapeHtml(field.label)}</dt>
            <dd class="detail-chips">${tagsHtml}</dd>
          </div>
        `;
      }

      const text = formatValue(field.value);
      if (!text) return "";
      const isLong = field.fullWidth || text.length > 42;
      return `
        <div class="detail-row ${isLong ? "detail-row--full" : ""}">
          <dt>${escapeHtml(field.label)}</dt>
          <dd>${escapeHtml(text)}</dd>
        </div>
      `;
    })
    .filter(Boolean)
    .join("");

  const stats = (options.sidebarStats ?? []).filter(
    (stat) => stat.label.trim().length > 0 && stat.value.trim().length > 0,
  );
  const statsHtml =
    stats.length > 0
      ? `
        <dl class="detail-sidebar-stats">
          ${stats
            .map(
              (stat) => `
                <div class="detail-stat">
                  <dt>${escapeHtml(stat.label)}</dt>
                  <dd>${escapeHtml(stat.value)}</dd>
                </div>
              `,
            )
            .join("")}
        </dl>
      `
      : "";

  const statusHtml = options.status
    ? `<span class="status-pill ${statusPillClass(options.status, options.statusVariant)}">${escapeHtml(options.status)}</span>`
    : "";

  const prevTitle = historyStack[historyStack.length - 1]?.title;
  const backBarHtml = prevTitle
    ? `
      <div class="detail-nav-bar">
        <button type="button" class="detail-back" aria-label="Back to ${escapeHtml(prevTitle)}">
          <span aria-hidden="true">&larr;</span>
          <span class="detail-back-label">Back to ${escapeHtml(prevTitle)}</span>
        </button>
      </div>
    `
    : "";

  const mediaAspectClass =
    options.mediaAspect === "video" ? " detail-media--video" : "";

  const modalAnimClass = mode === "open" ? " detail-modal--animate" : "";
  const bodyAnimClass = mode === "swap" ? " detail-body--swap" : "";

  activeOverlay.innerHTML = `
    <div class="detail-modal${modalAnimClass}" role="dialog" aria-modal="true" aria-labelledby="detail-modal-title" tabindex="-1">
      <button type="button" class="detail-close" aria-label="Close details">&times;</button>
      <aside class="detail-sidebar${bodyAnimClass}">
        <div class="detail-media${mediaAspectClass}">
          ${
            options.imageSrc
              ? `<img class="detail-image" src="${escapeHtml(options.imageSrc)}" alt="${escapeHtml(options.imageAlt)}" referrerpolicy="no-referrer" data-fallback />`
              : ""
          }
        </div>
        ${statsHtml}
      </aside>
      <div class="detail-body${bodyAnimClass}">
        ${backBarHtml}
        <div class="detail-header">
          <div>
            <h2 id="detail-modal-title">${escapeHtml(options.title)}</h2>
            ${options.subtitle ? `<p class="detail-subtitle">${escapeHtml(options.subtitle)}</p>` : ""}
          </div>
          ${statusHtml}
        </div>
        <dl class="detail-grid">
          ${rowsHtml || `<p class="detail-empty">No additional details available.</p>`}
        </dl>
      </div>
    </div>
  `;

  attachImageFallbacks(activeOverlay);

  activeOverlay
    .querySelector(".detail-close")
    ?.addEventListener("click", closeModal);

  activeOverlay
    .querySelector(".detail-back")
    ?.addEventListener("click", goBack);

  activeOverlay
    .querySelectorAll<HTMLButtonElement>("[data-chip-idx]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.chipIdx);
        clickHandlers[idx]?.();
      });
    });

  const bodyEl = activeOverlay.querySelector<HTMLElement>(".detail-body");
  if (bodyEl) bodyEl.scrollTop = 0;

  activeOverlay.querySelector<HTMLElement>(".detail-modal")?.focus();
}

export function openDetailModal(
  options: DetailModalOptions,
  nav?: { pushHistory?: boolean },
): void {
  if (isClosing) {
    finalizeClose(false);
  }

  const shouldPush = Boolean(nav?.pushHistory && currentOptions && activeOverlay);

  if (shouldPush && currentOptions) {
    historyStack.push(currentOptions);
  } else {
    historyStack.length = 0;
    activeTrigger = options.trigger ?? null;

    if (!activeOverlay) {
      prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const overlay = document.createElement("div");
      overlay.className = "detail-modal-overlay";
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closeModal();
      });
      document.body.appendChild(overlay);
      document.addEventListener("keydown", onKeyDown);
      activeOverlay = overlay;
    }
  }

  currentOptions = options;
  renderCurrentModal(shouldPush ? "swap" : "open");
}
