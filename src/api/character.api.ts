import type { Character } from "../types/character.types";

const DATA_URL = `${import.meta.env.BASE_URL}data/characters.json`;

function norm(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

const KNOWN_FACTIONS: Record<string, string> = {
  "eren jaeger": "Scout Regiment",
  "floch forster": "Scout Regiment",
  "ymir": "Scout Regiment",
  "reiner braun": "Warriors",
  "zeke jaeger": "Warriors",
  "hitch dreyse": "Military Police",
  "nile dawk": "Military Police",
};

export function getCharacterFaction(character: Character): string {
  const nameKey = norm(character.name);
  const groupName = character.groups?.[0]?.name?.trim();

  if (nameKey === "zeke jaeger") return KNOWN_FACTIONS[nameKey];

  if (groupName) {
    const g = norm(groupName);
    if (g.includes("scout") || g.includes("survey")) return "Scout Regiment";
    if (g.includes("garrison")) return "Garrison";
    if (g.includes("military police")) return "Military Police";
    if (g.includes("warrior") || g.includes("marley")) return "Warriors";
    if (g.includes("jaegerist") || g.includes("yeagerist")) return "Jaegerists";
    return groupName;
  }

  if (KNOWN_FACTIONS[nameKey]) return KNOWN_FACTIONS[nameKey];

  const haystack = [
    character.occupation,
    character.residence,
    character.affiliation,
    character.allegiance,
    character.roles,
  ]
    .flatMap((v) => (Array.isArray(v) ? v : v ? [String(v)] : []))
    .join(" ")
    .toLowerCase();

  if (haystack.includes("scout") || haystack.includes("survey corps")) return "Scout Regiment";
  if (haystack.includes("garrison")) return "Garrison";
  if (haystack.includes("military police")) return "Military Police";
  if (haystack.includes("warrior") || haystack.includes("marley")) return "Warriors";
  if (haystack.includes("jaegerist") || haystack.includes("yeagerist")) return "Jaegerists";

  return character.occupation ?? character.residence ?? "Paradis";
}

let allCharactersCache: Character[] | null = null;

export async function fetchAllCharacters(): Promise<Character[]> {
  if (allCharactersCache) return allCharactersCache;
  const res = await fetch(DATA_URL);
  if (!res.ok) {
    throw new Error(`Could not load characters (${res.status}). Please try again.`);
  }
  const data: Character[] = await res.json();
  allCharactersCache = data;
  return data;
}

export async function fetchImportantCharacters(names: string[]): Promise<Character[]> {
  const allCharacters = await fetchAllCharacters();
  const uniqueNames = [...new Map(names.map((n) => [n.trim().toLowerCase(), n.trim()])).values()];

  const characters: Character[] = [];
  const seen = new Set<string>();

  for (const name of uniqueNames) {
    const lower = name.toLowerCase();
    const match =
      allCharacters.find((c) => c.name.toLowerCase() === lower) ??
      allCharacters.find((c) => c.name.toLowerCase().includes(lower));
    if (!match) continue;
    const key = match.id != null ? `id:${match.id}` : `name:${match.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    characters.push(match);
  }

  if (characters.length === 0) {
    throw new Error("Could not load characters. Please try again.");
  }

  return characters;
}
