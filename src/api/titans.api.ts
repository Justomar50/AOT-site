import type { Titan } from "../types/titan.types";
import { fetchAllCharacters } from "./character.api";

const DATA_URL = `${import.meta.env.BASE_URL}data/titans.json`;

let titansCache: Titan[] | null = null;

function extractCharacterId(ref: string | { name?: string } | null | undefined): number | null {
  if (typeof ref !== "string") return null;
  const match = ref.match(/\/characters\/(\d+)/);
  return match ? Number(match[1]) : null;
}

function resolveCharacterRef(
  ref: string | { name?: string },
  byId: Map<number, string>,
): string {
  if (typeof ref !== "string") return ref.name ?? "";
  const id = extractCharacterId(ref);
  if (id === null) return ref;
  return byId.get(id) ?? ref;
}

export async function fetchTitans(): Promise<Titan[]> {
  if (titansCache) return titansCache;

  const [res, characters] = await Promise.all([
    fetch(DATA_URL),
    fetchAllCharacters().catch(() => []),
  ]);

  if (!res.ok) {
    throw new Error(`Failed to load titans (${res.status}). Please try again.`);
  }

  const titans: Titan[] = await res.json();

  const byId = new Map<number, string>();
  for (const character of characters) {
    if (character.id != null) byId.set(character.id, character.name);
  }

  const resolved = titans.map((titan) => {
    const currentId = extractCharacterId(titan.current_inheritor);
    const formerIds = Array.isArray(titan.former_inheritors)
      ? titan.former_inheritors
          .map((ref) => extractCharacterId(ref))
          .filter((id): id is number => id !== null)
      : [];

    return {
      ...titan,
      current_inheritor_id: currentId,
      former_inheritor_ids: formerIds,
      current_inheritor:
        characters.length > 0 && titan.current_inheritor
          ? resolveCharacterRef(titan.current_inheritor, byId)
          : titan.current_inheritor,
      former_inheritors:
        characters.length > 0 && Array.isArray(titan.former_inheritors)
          ? titan.former_inheritors.map((ref) => resolveCharacterRef(ref, byId))
          : titan.former_inheritors,
    };
  });

  if (characters.length > 0) {
    titansCache = resolved;
  }

  return resolved;
}
