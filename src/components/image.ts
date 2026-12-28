import placeholderPortrait from "../assets/placeholder-character.jpg";

export const PLACEHOLDER_IMAGE = placeholderPortrait;

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function attachImageFallbacks(root: ParentNode): void {
  root.querySelectorAll<HTMLImageElement>("img[data-fallback]").forEach((img) => {
    if (img.dataset.fallbackAttached === "true") return;
    img.dataset.fallbackAttached = "true";
    img.addEventListener(
      "error",
      () => {
        if (img.src !== PLACEHOLDER_IMAGE) img.src = PLACEHOLDER_IMAGE;
      },
      { once: true },
    );
    // Handle images that already failed before the listener was attached.
    if (img.complete && img.naturalWidth === 0 && img.src) img.src = PLACEHOLDER_IMAGE;
  });
}

function isUnknown(value: string): boolean {
  return value.trim().toLowerCase() === "unknown";
}

function formatGroupObject(value: Record<string, unknown>): string {
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const subGroups = value.sub_groups ?? value.subGroups;
  const subText = Array.isArray(subGroups)
    ? subGroups.map((sub) => formatValue(sub)).filter(Boolean)
    : [formatValue(subGroups)].filter(Boolean);
  const parts = [name && !isUnknown(name) ? name : "", ...subText].filter(Boolean);
  return parts.join(" · ");
}

function formatRelativeObject(value: Record<string, unknown>): string {
  const family = typeof value.family === "string" ? value.family.trim() : "";
  const members = value.members;
  const memberText = Array.isArray(members)
    ? members.map((member) => formatValue(member)).filter(Boolean).join(", ")
    : formatValue(members);
  if (family && memberText) return `${family}: ${memberText}`;
  return family || memberText;
}

export function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "string") {
    const cleaned = value.replace(/\s*\[\d+\]/g, "").trim();
    return cleaned === "" || isUnknown(cleaned) ? "" : cleaned;
  }

  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => formatValue(item)).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const hasGroupShape = "sub_groups" in record || "subGroups" in record;
    if (hasGroupShape) return formatGroupObject(record);
    if ("family" in record || "members" in record) return formatRelativeObject(record);

    const name = record.name;
    if (typeof name === "string" && !isUnknown(name)) return name.trim();
    const title = record.title ?? record.label;
    if (typeof title === "string" && !isUnknown(title)) return title.trim();
    return "";
  }

  return "";
}
