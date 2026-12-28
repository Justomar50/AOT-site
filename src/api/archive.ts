import type { Character } from "../types/character.types";
import type { Episode } from "../types/episode.types";
import type { Titan } from "../types/titan.types";
import { fetchAllCharacters } from "./character.api";
import { fetchEpisodes } from "./episode.api";
import { fetchTitans } from "./titans.api";

export type RefKind = "characters" | "titans" | "episodes";

export function extractRefId(ref: unknown, kind: RefKind): number | null {
  if (typeof ref !== "string") return null;
  const match = ref.match(new RegExp(`/${kind}/(\\d+)`));
  return match ? Number(match[1]) : null;
}

export interface ArchiveIndex {
  characters: Character[];
  titans: Titan[];
  episodes: Episode[];
  characterById: Map<number, Character>;
  titanById: Map<number, Titan>;
  episodeById: Map<number, Episode>;
  titansByCharacterId: Map<number, Titan[]>;
}

let archivePromise: Promise<ArchiveIndex> | null = null;

export function loadArchiveIndex(): Promise<ArchiveIndex> {
  if (archivePromise) return archivePromise;

  archivePromise = Promise.all([
    fetchAllCharacters(),
    fetchTitans(),
    fetchEpisodes(),
  ])
    .then(([characters, titans, episodes]) => {
      const characterById = new Map<number, Character>();
      for (const character of characters) {
        if (character.id != null) characterById.set(character.id, character);
      }

      const titanById = new Map<number, Titan>();
      const titansByCharacterId = new Map<number, Titan[]>();

      const addCharacterTitan = (characterId: number, titan: Titan) => {
        const list = titansByCharacterId.get(characterId) ?? [];
        if (!list.some((existing) => existing.id === titan.id)) {
          list.push(titan);
          titansByCharacterId.set(characterId, list);
        }
      };

      for (const titan of titans) {
        if (titan.id != null) titanById.set(titan.id, titan);
        if (titan.current_inheritor_id != null) {
          addCharacterTitan(titan.current_inheritor_id, titan);
        }
        for (const formerId of titan.former_inheritor_ids ?? []) {
          addCharacterTitan(formerId, titan);
        }
      }

      const episodeById = new Map<number, Episode>();
      for (const episode of episodes) {
        if (episode.id != null) episodeById.set(episode.id, episode);
      }

      return {
        characters,
        titans,
        episodes,
        characterById,
        titanById,
        episodeById,
        titansByCharacterId,
      };
    })
    .catch((error) => {
      archivePromise = null;
      throw error;
    });

  return archivePromise;
}
